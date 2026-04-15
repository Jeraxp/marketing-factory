import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(SCRIPT_DIR, '..');
dotenv.config();
dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

const PROMPTS_FILE = path.join(SCRIPT_DIR, 'blog-post-image-prompts.taskdun.json');
const OUTPUT_ROOT = path.join(process.cwd(), 'data', 'blog-images');

const MODEL = String(process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1');
const SIZE = String(process.env.BLOG_IMAGE_SIZE || '1200x628');
const QUALITY = String(process.env.OPENAI_IMAGE_QUALITY || 'high');
const OUTPUT_FORMAT = String(process.env.OPENAI_IMAGE_OUTPUT_FORMAT || 'png');
const DELAY_MS = Number(process.env.BLOG_IMAGE_DELAY_MS || 1800);
const MAX_RETRIES = Number(process.env.BLOG_IMAGE_MAX_RETRIES || 2);

const argv = new Set(process.argv.slice(2));
const isDryRun = argv.has('--dry-run');

if (!isDryRun && !process.env.OPENAI_API_KEY) {
  console.error('ERROR: OPENAI_API_KEY is not set.');
  process.exit(1);
}

const openai = isDryRun ? null : new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeFileName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

async function loadPrompts() {
  const raw = await fs.readFile(PROMPTS_FILE, 'utf-8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Prompts file is empty or invalid.');
  }
  return parsed;
}

async function generateOne(item, outputDir) {
  const mergedPrompt = [
    item.prompt,
    '',
    'Render as a premium blog hero visual.',
    'Do not render any readable words, captions, labels, watermarks, or logos.'
  ].join('\n');

  const modelCandidates = [MODEL, 'gpt-image-1', 'gpt-image-1.5'].filter((m, i, arr) => m && arr.indexOf(m) === i);
  let lastError = null;
  let usedModel = null;

  for (const modelName of modelCandidates) {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await openai.images.generate({
          model: modelName,
          prompt: mergedPrompt,
          size: SIZE,
          n: 1,
          quality: QUALITY,
          output_format: OUTPUT_FORMAT
        });

        const b64 = response?.data?.[0]?.b64_json;
        if (!b64) {
          throw new Error('OpenAI response missing b64_json');
        }

        const filename = `${item.id}-${sanitizeFileName(item.slug)}.${OUTPUT_FORMAT}`;
        const filepath = path.join(outputDir, filename);
        const buffer = Buffer.from(b64, 'base64');
        await fs.writeFile(filepath, buffer);
        usedModel = modelName;

        return {
          ...item,
          success: true,
          filename,
          filepath,
          bytes: buffer.length,
          attempts: attempt + 1,
          model: usedModel
        };
      } catch (error) {
        lastError = error;
        const message = String(error?.message || '');
        const forceModelFallback =
          message.includes('must be verified to use the model') ||
          message.includes('model_not_found') ||
          message.includes('does not have access to model');

        if (forceModelFallback) {
          break;
        }

        if (attempt < MAX_RETRIES) {
          await sleep(1200 * (attempt + 1));
          continue;
        }
      }
    }
  }

  return {
    ...item,
    success: false,
    error: String(lastError?.message || lastError || 'unknown_error'),
    attempts: MAX_RETRIES + 1,
    model: usedModel || MODEL
  };
}

async function main() {
  const prompts = await loadPrompts();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputDir = path.join(OUTPUT_ROOT, `blog-batch-${stamp}`);
  await fs.mkdir(outputDir, { recursive: true });

  console.log(`Blog image batch: ${prompts.length} images`);
  console.log(`Model: ${MODEL} | Size: ${SIZE} | Quality: ${QUALITY} | Format: ${OUTPUT_FORMAT}`);
  console.log(`Output dir: ${outputDir}`);

  if (isDryRun) {
    prompts.forEach((p) => {
      console.log(`- [${p.id}] ${p.title} (${p.slug})`);
    });
    return;
  }

  const results = [];
  for (let i = 0; i < prompts.length; i++) {
    const item = prompts[i];
    console.log(`\n[${i + 1}/${prompts.length}] Generating ${item.id} - ${item.title}...`);
    const result = await generateOne(item, outputDir);
    results.push(result);

    if (result.success) {
      console.log(`OK -> ${result.filename} (${Math.round(result.bytes / 1024)} KB)`);
    } else {
      console.log(`FAIL -> ${result.error}`);
    }

    if (i < prompts.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  const success = results.filter((r) => r.success).length;
  const failed = results.length - success;

  const manifest = {
    generatedAt: new Date().toISOString(),
    config: {
      model: MODEL,
      size: SIZE,
      quality: QUALITY,
      format: OUTPUT_FORMAT,
      delayMs: DELAY_MS,
      maxRetries: MAX_RETRIES
    },
    total: results.length,
    success,
    failed,
    items: results.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      style: r.style,
      success: r.success,
      filename: r.filename || null,
      filepath: r.filepath || null,
      bytes: r.bytes || null,
      attempts: r.attempts || null,
      model: r.model || MODEL,
      error: r.error || null
    }))
  };

  const manifestPath = path.join(outputDir, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

  console.log('\nDone.');
  console.log(`Success: ${success}/${results.length}`);
  console.log(`Manifest: ${manifestPath}`);
}

main().catch((err) => {
  console.error('Fatal:', err.message || err);
  process.exit(1);
});
