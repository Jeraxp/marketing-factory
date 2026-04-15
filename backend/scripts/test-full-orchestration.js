import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { orchestrateAlcateia } from '../src/services/simbiose-orchestrator.service.js';

function isPlaceholderKey(value = '') {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return true;
  return [
    'sua_chave_openai_aqui',
    'cole_openai_api_key_aqui',
    'your_openai_api_key_here',
    'changeme',
    'placeholder'
  ].some((token) => normalized.includes(token));
}

function sanitizeCompanyName(raw = '') {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function unwrapTaskMapping(payload) {
  if (!payload || typeof payload !== 'object') return {};
  if (payload.taskMapping && typeof payload.taskMapping === 'object') {
    return payload.taskMapping;
  }
  return payload;
}

async function findDefaultInputFile(companyHint = 'taskdun') {
  const inputDir = path.resolve(process.cwd(), 'resultados_simbiose', 'nexus_made', 'inputs');
  const files = await fs.readdir(inputDir);
  const candidates = files
    .filter((name) => name.endsWith('-inputs.json'))
    .filter((name) => name.toLowerCase().includes(companyHint.toLowerCase()));

  if (candidates.length === 0) {
    throw new Error(`Nenhum mock encontrado em ${inputDir} com filtro "${companyHint}"`);
  }

  const withStats = await Promise.all(
    candidates.map(async (name) => {
      const fullPath = path.join(inputDir, name);
      const stats = await fs.stat(fullPath);
      return { name, fullPath, mtimeMs: stats.mtimeMs };
    })
  );

  withStats.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return withStats[0].fullPath;
}

function parseArgs(argv = []) {
  const args = { inputPath: '', companyHint: 'taskdun', forceClientId: '' };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--input' && argv[i + 1]) {
      args.inputPath = argv[++i];
      continue;
    }
    if (token === '--company' && argv[i + 1]) {
      args.companyHint = argv[++i];
      continue;
    }
    if (token === '--client-id' && argv[i + 1]) {
      args.forceClientId = argv[++i];
      continue;
    }
  }
  return args;
}

function extractTaskPagesInfo(frontend = {}) {
  const raw = frontend?.task_pages || {};
  const data = raw?.data || raw || {};
  return {
    raw,
    data,
    previewUrl: data.preview_url || data.previewUrl || data.public_url || data.publicUrl || '',
    localPath: data.local_path || data.localPath || ''
  };
}

async function analyzeHtmlFromPath(localPath = '') {
  if (!localPath) return { exists: false };
  try {
    const html = await fs.readFile(localPath, 'utf-8');
    const sectionCount = (html.match(/<section\b/gi) || []).length;
    const faqCount = (html.match(/class=\"faq-item\"/gi) || []).length;
    const primaryButtonCount = (html.match(/class=\"btn btn-primary\"/gi) || []).length;
    const hasHero = /<h1>[\s\S]*?<\/h1>/i.test(html);
    const hasLeadSection = /id=\"lead-conversao\"/i.test(html);

    return {
      exists: true,
      sectionCount,
      faqCount,
      primaryButtonCount,
      hasHero,
      hasLeadSection
    };
  } catch {
    return { exists: false };
  }
}

async function main() {
  const startedAt = Date.now();
  const { inputPath, companyHint, forceClientId } = parseArgs(process.argv.slice(2));

  const apiKey = process.env.OPENAI_API_KEY;
  if (isPlaceholderKey(apiKey)) {
    throw new Error(
      'OPENAI_API_KEY invalida no backend/.env. Preencha com chave real antes do teste E2E.'
    );
  }

  const resolvedInputPath = inputPath
    ? path.resolve(process.cwd(), inputPath)
    : await findDefaultInputFile(companyHint);

  const rawInput = await fs.readFile(resolvedInputPath, 'utf-8');
  const taskMapping = unwrapTaskMapping(JSON.parse(rawInput));
  if (!taskMapping.nome_empresa) {
    throw new Error(`Mock sem nome_empresa: ${resolvedInputPath}`);
  }

  if (!taskMapping.clientId) {
    const base = sanitizeCompanyName(taskMapping.nome_empresa) || 'cliente';
    taskMapping.clientId = `${base}-${Date.now()}`;
  }
  if (forceClientId) {
    taskMapping.clientId = String(forceClientId).trim();
  }

  console.log('== TESTE E2E ORQUESTRACAO ==');
  console.log(`Input: ${resolvedInputPath}`);
  console.log(`Empresa: ${taskMapping.nome_empresa}`);
  console.log(`Client ID: ${taskMapping.clientId}`);
  console.log('');

  const result = await orchestrateAlcateia(taskMapping);

  const taskPages = extractTaskPagesInfo(result?.frontend || {});
  const html = await analyzeHtmlFromPath(taskPages.localPath);

  const report = {
    timestamp: new Date().toISOString(),
    duration_sec: Number(((Date.now() - startedAt) / 1000).toFixed(2)),
    input_file: resolvedInputPath,
    client: result?.cliente || {},
    metricas: result?.metricas || {},
    checks: {
      success: Boolean(result?.success),
      has_pense: Boolean(result?.frontend?.pense),
      has_tvid: Boolean(result?.frontend?.tvid),
      has_chatbot: Boolean(result?.frontend?.chatbot),
      has_task_pages: Boolean(result?.frontend?.task_pages),
      task_pages_preview_url: taskPages.previewUrl || null,
      task_pages_local_path: taskPages.localPath || null,
      html_analysis: html
    }
  };

  const reportDir = path.resolve(process.cwd(), 'resultados_simbiose', 'tests');
  await fs.mkdir(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, `orquestracao-report-${Date.now()}.json`);
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

  console.log('== RESUMO ==');
  console.log(`success: ${report.checks.success}`);
  console.log(`pense: ${report.checks.has_pense}`);
  console.log(`tvid: ${report.checks.has_tvid}`);
  console.log(`chatbot: ${report.checks.has_chatbot}`);
  console.log(`task_pages: ${report.checks.has_task_pages}`);
  console.log(`task_pages_url: ${report.checks.task_pages_preview_url || 'N/A'}`);
  console.log(`task_pages_file: ${report.checks.task_pages_local_path || 'N/A'}`);
  console.log(`html_sections: ${report.checks.html_analysis.sectionCount ?? 0}`);
  console.log(`html_faq: ${report.checks.html_analysis.faqCount ?? 0}`);
  console.log(`tempo_total: ${report.metricas.tempo_total || report.duration_sec}s`);
  console.log(`relatorio: ${reportPath}`);
}

main().catch((error) => {
  console.error(`ERRO: ${error.message}`);
  process.exit(1);
});
