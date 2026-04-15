import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const client = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const SDXL_MODEL_ID = 'stability.stable-diffusion-xl-v1';
const IMAGES_BASE_PATH = 'data/generated-images';
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 segundos

/**
 * Gera uma única imagem usando Stable Diffusion XL
 * @param {string} prompt - Prompt otimizado para SDXL
 * @param {Object} params - Parâmetros de geração
 * @param {number} params.width - Largura (default: 1024)
 * @param {number} params.height - Altura (default: 1024)
 * @param {number} params.cfg_scale - Guidance scale (default: 7)
 * @param {number} params.steps - Número de steps (default: 50)
 * @param {number} params.seed - Seed para reprodutibilidade (opcional)
 * @param {string} params.negative_prompt - Prompt negativo (opcional)
 * @param {number} retries - Número de tentativas (interno)
 * @returns {Promise<Object>} { success, imageBase64, metadata }
 */
export async function generateImageSDXL(prompt, params = {}, retries = 0) {
    try {
        // Validar prompt
        if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
            throw new Error('Prompt inválido: deve ser uma string não vazia');
        }

        if (prompt.length > 1000) {
            throw new Error('Prompt muito longo: máximo 1000 caracteres');
        }

        // Parâmetros padrão otimizados para QUALIDADE MÁXIMA ABSOLUTA
        const {
            width = 1024,
            height = 1024,
            cfg_scale = 10, // Máxima fidelidade ao prompt
            steps = 100, // Máxima qualidade (100 steps = perfeição)
            seed = Math.floor(Math.random() * 4294967295),
            negative_prompt = 'text, letters, words, typography, writing, captions, labels, blurry, low quality, distorted, ugly, bad anatomy, watermark, signature, amateur, pixelated, jpeg artifacts, compression, noise, grain, artifacts'
        } = params;

        console.log(`🎨 Gerando imagem com SDXL...`);
        console.log(`   Prompt: "${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}"`);
        console.log(`   Params: ${width}x${height}, steps=${steps}, cfg=${cfg_scale}`);

        const startTime = Date.now();

        // Payload para SDXL
        const payload = {
            text_prompts: [
                {
                    text: prompt,
                    weight: 1.0
                },
                {
                    text: negative_prompt,
                    weight: -1.0
                }
            ],
            cfg_scale,
            steps,
            seed,
            width,
            height
        };

        const command = new InvokeModelCommand({
            modelId: SDXL_MODEL_ID,
            contentType: 'application/json',
            accept: 'application/json',
            body: JSON.stringify(payload)
        });

        // Invocar Bedrock com timeout
        const response = await Promise.race([
            client.send(command),
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Timeout: geração demorou mais de 60s')), 60000)
            )
        ]);

        const endTime = Date.now();
        const generationTime = (endTime - startTime) / 1000;

        // Parse da resposta
        const responseBody = JSON.parse(new TextDecoder().decode(response.body));

        if (!responseBody.artifacts || responseBody.artifacts.length === 0) {
            throw new Error('Nenhuma imagem foi gerada pelo SDXL');
        }

        const artifact = responseBody.artifacts[0];

        if (!artifact.base64 || artifact.base64.length === 0) {
            throw new Error('Imagem gerada está vazia');
        }

        // Validar imagem
        if (!validateImage(artifact.base64)) {
            throw new Error('Imagem gerada é inválida');
        }

        // Calcular custo estimado
        // SDXL no Bedrock: ~$0.04 por imagem (1024x1024, 50 steps)
        // Com 100 steps: ~$0.08 por imagem (MÁXIMA QUALIDADE)
        const estimatedCost = (steps / 50) * 0.04;

        console.log(`✅ Imagem gerada em ${generationTime.toFixed(2)}s`);
        console.log(`   Tamanho: ${(artifact.base64.length * 0.75 / 1024).toFixed(2)} KB`);
        console.log(`   Custo estimado: $${estimatedCost.toFixed(3)}`);

        return {
            success: true,
            imageBase64: artifact.base64,
            metadata: {
                model: SDXL_MODEL_ID,
                timestamp: new Date().toISOString(),
                generationTime: parseFloat(generationTime.toFixed(2)),
                estimatedCost: parseFloat(estimatedCost.toFixed(3)),
                parameters: {
                    width,
                    height,
                    cfg_scale,
                    steps,
                    seed: artifact.seed || seed
                },
                prompt: prompt.substring(0, 200), // Primeiros 200 chars para log
                finishReason: artifact.finishReason
            }
        };

    } catch (error) {
        console.error(`❌ Erro ao gerar imagem:`, error.message);

        // Retry logic para erros temporários
        if (isRetryableError(error) && retries < MAX_RETRIES) {
            console.log(`⏳ Tentando novamente (${retries + 1}/${MAX_RETRIES})...`);
            await sleep(RETRY_DELAY * (retries + 1)); // Backoff exponencial
            return generateImageSDXL(prompt, params, retries + 1);
        }

        return {
            success: false,
            error: error.message,
            errorType: classifyError(error),
            metadata: {
                timestamp: new Date().toISOString(),
                retries,
                prompt: prompt.substring(0, 200)
            }
        };
    }
}

/**
 * Gera múltiplas imagens em paralelo
 * @param {Array<Object>} prompts - Array de { prompt, name, params }
 * @param {number} maxConcurrent - Máximo de gerações simultâneas (default: 4)
 * @returns {Promise<Array<Object>>} Array de resultados
 */
export async function generateMultipleImages(prompts, maxConcurrent = 4) {
    console.log(`🎨 Gerando ${prompts.length} imagens em paralelo (máx ${maxConcurrent} simultâneas)...`);

    const results = [];
    const startTime = Date.now();

    // Processar em batches para controlar concorrência
    for (let i = 0; i < prompts.length; i += maxConcurrent) {
        const batch = prompts.slice(i, i + maxConcurrent);

        console.log(`\n📦 Batch ${Math.floor(i / maxConcurrent) + 1}/${Math.ceil(prompts.length / maxConcurrent)}`);

        const batchPromises = batch.map(async (item) => {
            const result = await generateImageSDXL(item.prompt, item.params || {});
            return {
                name: item.name,
                prompt: item.prompt,
                ...result
            };
        });

        const batchResults = await Promise.allSettled(batchPromises);

        batchResults.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                results.push(result.value);
            } else {
                results.push({
                    name: batch[index].name,
                    prompt: batch[index].prompt,
                    success: false,
                    error: result.reason.message
                });
            }
        });
    }

    const endTime = Date.now();
    const totalTime = (endTime - startTime) / 1000;

    const successCount = results.filter(r => r.success).length;
    const failCount = results.length - successCount;
    const totalCost = results
        .filter(r => r.success)
        .reduce((sum, r) => sum + (r.metadata?.estimatedCost || 0), 0);

    console.log(`\n✅ Geração completa em ${totalTime.toFixed(2)}s`);
    console.log(`   Sucessos: ${successCount}/${results.length}`);
    console.log(`   Falhas: ${failCount}`);
    console.log(`   Custo total: $${totalCost.toFixed(3)}`);

    return results;
}

/**
 * Salva imagem base64 em arquivo local
 * @param {string} imageBase64 - Imagem em base64
 * @param {string} clientId - ID do cliente
 * @param {string} imageName - Nome do arquivo (sem extensão)
 * @returns {Promise<string>} Path do arquivo salvo
 */
export async function saveImageLocally(imageBase64, clientId, imageName) {
    try {
        // Criar diretório do cliente se não existir
        const clientDir = path.join(IMAGES_BASE_PATH, clientId);
        await fs.mkdir(clientDir, { recursive: true });

        // Converter base64 para buffer
        const imageBuffer = Buffer.from(imageBase64, 'base64');

        // Path completo do arquivo
        const fileName = `${imageName}.png`;
        const filePath = path.join(clientDir, fileName);

        // Salvar arquivo
        await fs.writeFile(filePath, imageBuffer);

        console.log(`💾 Imagem salva: ${filePath}`);

        return filePath;

    } catch (error) {
        console.error(`❌ Erro ao salvar imagem:`, error.message);
        throw error;
    }
}

/**
 * Valida se a imagem gerada é válida
 * @param {string} imageBase64 - Imagem em base64
 * @returns {boolean} true se válida
 */
export function validateImage(imageBase64) {
    if (!imageBase64 || typeof imageBase64 !== 'string') {
        return false;
    }

    // Verificar tamanho mínimo (1KB em base64 ≈ 1365 caracteres)
    if (imageBase64.length < 1365) {
        return false;
    }

    // Verificar se é base64 válido (regex simples)
    const base64Regex = /^[A-Za-z0-9+/]+={0,2}$/;
    if (!base64Regex.test(imageBase64)) {
        return false;
    }

    return true;
}

/**
 * Verifica se o erro é temporário e pode ser retentado
 * @param {Error} error - Erro capturado
 * @returns {boolean} true se pode retentar
 */
function isRetryableError(error) {
    const retryableMessages = [
        'timeout',
        'ECONNRESET',
        'ETIMEDOUT',
        'ENOTFOUND',
        'throttl',
        'rate limit',
        'service unavailable',
        'temporarily unavailable'
    ];

    const errorMessage = error.message.toLowerCase();
    return retryableMessages.some(msg => errorMessage.includes(msg));
}

/**
 * Classifica o tipo de erro
 * @param {Error} error - Erro capturado
 * @returns {string} Tipo do erro
 */
function classifyError(error) {
    const message = error.message.toLowerCase();

    if (message.includes('timeout')) return 'TIMEOUT';
    if (message.includes('throttl') || message.includes('rate limit')) return 'RATE_LIMIT';
    if (message.includes('quota')) return 'QUOTA_EXCEEDED';
    if (message.includes('invalid') || message.includes('inválido')) return 'INVALID_INPUT';
    if (message.includes('permission') || message.includes('unauthorized')) return 'PERMISSION_DENIED';
    if (message.includes('not found') || message.includes('unavailable')) return 'MODEL_UNAVAILABLE';

    return 'UNKNOWN';
}

/**
 * Sleep helper para retry logic
 * @param {number} ms - Milissegundos para esperar
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
