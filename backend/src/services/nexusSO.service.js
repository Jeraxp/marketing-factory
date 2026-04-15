import OpenAI from 'openai';
// import mongodbService from './mongodb.service.js'; // TEMPORARIAMENTE DESABILITADO PARA MVP
// import DalleRagAgentService from './dalle-rag-agent.service.js'; // DEPRECATED: Usamos Kontext Flux 2 Pro
// Importações de imagens (Kontext/sharp) serão feitas dinamicamente conforme provider,
// para permitir rodar o MVP sem depender de cota externa do Kontext e sem depender de sharp.
import { createLLMText } from '../utils/llm-compat.js';
import { createAgentLLMClient } from '../config/llmProvider.js';
import { querySalesRAG } from '../config/salesRAG-simple.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { createFromTemplate as createTypebotFromTemplate } from './typebot.service.js';
import { loadClient } from './storage.service.js';
import {
    ensureLeadsWebhookTokenForUser,
    findTaskdunnerByCompanyName,
    findUserById
} from './auth.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function readNexusPromptFile(promptFilename) {
    const candidates = [
        process.env.TASKDUN_PROMPTS_DIR
            ? path.join(process.env.TASKDUN_PROMPTS_DIR, promptFilename)
            : null,
        path.join(__dirname, '../../prompts', promptFilename), // backend/prompts (preferencial)
        path.join(__dirname, '../../../prompts', promptFilename), // /app/prompts (Docker/legacy)
        path.join(process.cwd(), 'backend', 'prompts', promptFilename),
        path.join(process.cwd(), 'prompts', promptFilename),
        path.join('/prompts', promptFilename) // compat legacy
    ].filter(Boolean);

    for (const p of candidates) {
        try {
            const txt = await fs.readFile(p, 'utf-8');
            console.log(`✅ Prompt ${promptFilename} carregado (${p})`);
            return txt;
        } catch (err) {
            // tenta próximo caminho
        }
    }

    throw new Error(`Não foi possível localizar ${promptFilename} em: ${candidates.join(', ')}`);
}

// Carregar prompt-mestre do Nexus dinamicamente (sem derrubar backend)
let NEXUS_SO_SYSTEM_PROMPT = '';
try {
    NEXUS_SO_SYSTEM_PROMPT = await readNexusPromptFile('prompt_nexus.md');
} catch (error) {
    console.error('⚠️  Erro ao carregar prompt_nexus.md:', error);
    NEXUS_SO_SYSTEM_PROMPT = 'Você é Nexus, orquestrador de outputs da Taskdun.';
}

const nexusLLM = createAgentLLMClient({
    agentName: 'nexus',
    openaiModelEnv: 'OPENAI_NEXUS_MODEL',
    defaultOpenAIModel: 'gpt-5.3-codex'
});
const nexusClient = nexusLLM.client;
const NEXUS_DEPLOYMENT = nexusLLM.model;
console.log(`🤖 Nexus provider: ${nexusLLM.provider} | model: ${NEXUS_DEPLOYMENT}`);

function pickFirstString(...values) {
    for (const value of values) {
        if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
}

const NEXUS_CODER_DEPLOYMENT = pickFirstString(
    process.env.OPENAI_NEXUS_CODER_MODEL,
    process.env.OPENAI_NEXUS_FAST_MODEL,
    NEXUS_DEPLOYMENT
);
const NEXUS_CODER_ENABLED = NEXUS_CODER_DEPLOYMENT !== NEXUS_DEPLOYMENT;
if (NEXUS_CODER_ENABLED) {
    console.log(`🤖 Nexus technical model: ${NEXUS_CODER_DEPLOYMENT} (roteamento híbrido ativo)`);
} else {
    console.log(`🤖 Nexus technical model: ${NEXUS_CODER_DEPLOYMENT} (fallback no modelo principal)`);
}

const assistantsLLM = createAgentLLMClient({
    agentName: 'assistant',
    openaiModelEnv: 'OPENAI_ASSISTANT_MODEL',
    defaultOpenAIModel: 'gpt-4.1-mini'
});
const assistantsMgmtClient = assistantsLLM.client;
const ASSISTANT_MODEL = assistantsLLM.model;
console.log(`🤖 Assistant provider: ${assistantsLLM.provider} | model: ${ASSISTANT_MODEL}`);

// OpenAI (para imagens GPT Image 1.5 / fallback)
const openaiClient = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

function getImagesProvider() {
    const provider = String(process.env.TASKDUN_IMAGES_PROVIDER || 'kontext').trim().toLowerCase();
    if (!provider) return 'kontext';
    if (['off', 'false', 'none', 'disable', 'disabled'].includes(provider)) return 'off';
    if (['openai', 'gpt-image', 'gpt-image-1', 'gpt-image-1.5'].includes(provider)) return 'openai';
    if (['kontext', 'flux', 'kontext-flux', 'flux-2-pro'].includes(provider)) return 'kontext';
    return provider;
}

async function generateImagesOpenAI(prompts) {
    if (!openaiClient) {
        throw new Error('OPENAI_API_KEY não configurado (necessário para TASKDUN_IMAGES_PROVIDER=openai)');
    }

    const model = String(process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1.5');
    const size = String(process.env.OPENAI_IMAGE_SIZE || '1024x1024');
    const nativeText = String(process.env.OPENAI_IMAGE_NATIVE_TEXT || 'true').toLowerCase() !== 'false';

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const maxRetries = Number(process.env.OPENAI_IMAGE_MAX_RETRIES || 4);
    const rateLimitBackoffMs = Number(process.env.OPENAI_IMAGE_RATE_LIMIT_BACKOFF_MS || 22000); // 3 RPM ~ 20s por request
    const quality = String(process.env.OPENAI_IMAGE_QUALITY || 'high'); // auto|low|medium|high (gpt-image models)
    const outputFormat = String(process.env.OPENAI_IMAGE_OUTPUT_FORMAT || 'png'); // png|jpeg|webp (gpt-image models)

    const results = [];
    for (const promptObj of prompts) {
        const headline = String(promptObj?.metadata?.headline || '').replace(/\s+/g, ' ').trim();
        const basePrompt = String(promptObj?.prompt || '').trim();
        const finalPrompt = nativeText
            ? (headline
                ? `${basePrompt}\n\nThis is a 1080x1080 Instagram feed advertisement in Brazilian Portuguese. Render exactly one text element in the image: the headline "${headline}". Do not render any other words, paragraphs, captions, CTA blocks, labels, logos, or watermarks. Keep the headline readable, premium, and naturally integrated into the composition.`
                : `${basePrompt}\n\nThis is a 1080x1080 Instagram feed advertisement. Do not render any words, letters, captions, logos, or watermarks.`)
            : basePrompt;

        let lastError = null;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                // IMPORTANTE (OpenAI docs 2026):
                // Para GPT image models, `response_format` NÃO é suportado e o retorno já vem em `b64_json`.
                const response = await openaiClient.images.generate({
                    model,
                    prompt: finalPrompt,
                    size,
                    n: 1,
                    quality,
                    output_format: outputFormat
                });

                const b64 = response?.data?.[0]?.b64_json || null;
                if (!b64) throw new Error('OpenAI image response sem b64_json');

                results.push({
                    success: true,
                    name: promptObj.name,
                    prompt: finalPrompt,
                    imageBase64: b64,
                    metadata: {
                        ...(promptObj.metadata || {}),
                        model,
                        provider: 'openai',
                        size,
                        estimatedCost: 0
                    }
                });

                lastError = null;
                break;
            } catch (error) {
                lastError = error;
                const status = error?.status || error?.response?.status || null;
                const errMsg = String(error?.message || error || '');
                console.warn(`   ⚠️ OpenAI image falhou (${promptObj?.name || 'image'}), attempt ${attempt + 1}/${maxRetries + 1}${status ? `, status ${status}` : ''}: ${errMsg}`);
                const isRateLimit =
                    errMsg.includes('429') ||
                    errMsg.toLowerCase().includes('rate limit') ||
                    errMsg.toLowerCase().includes('too many requests');

                // Erros que NÃO valem retry (ex.: billing/limite travado, prompt inválido, etc.)
                const isBillingHardLimit =
                    errMsg.toLowerCase().includes('billing hard limit') ||
                    errMsg.includes('code 4000') ||
                    errMsg.includes('4000');

                const isInvalidRequest = status === 400 && !isRateLimit;

                if (isRateLimit && attempt < maxRetries) {
                    await sleep(rateLimitBackoffMs);
                    continue;
                }
                if ((isBillingHardLimit || isInvalidRequest) && attempt < maxRetries) {
                    // Não adianta insistir (economiza tempo)
                    break;
                }
                if (attempt < maxRetries) {
                    // backoff simples para outros erros transitórios
                    await sleep(1500 * Math.max(1, attempt + 1));
                    continue;
                }
            }
        }

        if (lastError) {
            results.push({
                success: false,
                name: promptObj?.name,
                prompt: promptObj?.prompt,
                error: String(lastError?.message || lastError || 'unknown_error')
            });
        }
    }
    return results;
}

/**
 * Cria chat completion no OpenAI configurado para o Nexus.
 * A compatibilidade de payload/modelo fica centralizada em createLLMText.
 */
async function createNexusChatCompletion({ messages, maxOutputTokens }) {
    // Mantém compatibilidade com GPT-5 (Responses API) e modelos chat (Chat Completions).
    const { raw, text, api } = await createLLMText({
        client: nexusClient,
        deployment: NEXUS_DEPLOYMENT,
        messages,
        maxOutputTokens,
        temperature: 1.0
    });
    return { raw, text, api };
}

/**
 * Cria completion técnica no modelo codex (quando configurado).
 * Se não houver modelo técnico dedicado, usa o principal.
 */
async function createNexusTechnicalCompletion({ messages, maxOutputTokens }) {
    try {
        const { raw, text, api } = await createLLMText({
            client: nexusClient,
            deployment: NEXUS_CODER_DEPLOYMENT,
            messages,
            maxOutputTokens,
            temperature: 1.0
        });
        return { raw, text, api };
    } catch (error) {
        const errorText = String(error?.message || error || '').toLowerCase();
        const shouldFallback =
            NEXUS_CODER_DEPLOYMENT !== NEXUS_DEPLOYMENT &&
            (
                errorText.includes('model') && (errorText.includes('not found') || errorText.includes('not exist') || errorText.includes('does not exist')) ||
                errorText.includes('insufficient') ||
                errorText.includes('permission') ||
                errorText.includes('access denied') ||
                errorText.includes('not available')
            );

        if (!shouldFallback) {
            throw error;
        }

        console.warn(`⚠️ Modelo técnico indisponível (${NEXUS_CODER_DEPLOYMENT}). Fallback para ${NEXUS_DEPLOYMENT}.`);
        const { raw, text, api } = await createLLMText({
            client: nexusClient,
            deployment: NEXUS_DEPLOYMENT,
            messages,
            maxOutputTokens,
            temperature: 1.0
        });
        return { raw, text, api };
    }
}

/**
 * NEXUS SO (Simbiose Orchestrator) Service
 * 
 * Orquestrador inteligente baseado em GPT-5 que:
 * - Analisa qualidade do P.E.N.S.E.
 * - Decide outputs opcionais
 * - Monitora performance
 * - Gera insights
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-19
 */

class NexusSOService {
    constructor() {
        this.cache = new Map(); // Cache de análises para performance (não economia)
        this.analysisCount = 0;
        this.dailyLimit = Infinity; // SEM LIMITES - Cliente paga, cliente recebe qualidade
        // DEPRECATED: DALL-E removido - Usamos Kontext Flux 2 Pro
        // this.dalleService = null;
    }

    // DEPRECATED: DALL-E removido - Usamos Kontext Flux 2 Pro
    // _getDalleService() { ... }

    /**
     * Reescreve prompt rejeitado por content policy usando o modelo técnico (codex)
     * TASKDUN: "Corrigir no código e na mente!"
     * @param {string} originalPrompt - Prompt original que foi rejeitado
     * @param {string} errorMessage - Mensagem de erro recebida
     * @returns {Promise<string>} - Prompt reescrito e seguro
     */
    async _rewriteRejectedPrompt(originalPrompt, errorMessage) {
        try {
            console.log(`   🧠 NEXUS reescrevendo prompt rejeitado com modelo técnico ${nexusLLM.provider}:${NEXUS_CODER_DEPLOYMENT}...`);

            const systemPrompt = `Você é um especialista em reescrever prompts de imagem que foram rejeitados por content policies de geradores de IA.

REGRAS:
1. Sempre responda APENAS com o prompt reescrito, nada mais
2. O prompt deve ser em INGLÊS
3. Remova qualquer termo que possa ser interpretado como violência, armas, ou conteúdo sensível
4. Substitua termos como "knife", "cutting", "precision tools", "sharp" por alternativas seguras
5. Mantenha a essência criativa e o objetivo visual do prompt original
6. Adicione termos como "peaceful", "professional", "safe for work", "elegant" para garantir aprovação
7. Mantenha o formato 1080x1080 square se mencionado`;

            const userPrompt = `O seguinte prompt de imagem foi rejeitado com o erro: "${errorMessage}"

PROMPT ORIGINAL:
${originalPrompt}

Reescreva o prompt para evitar a rejeição, mantendo a essência visual e o objetivo de comunicação. Responda APENAS com o novo prompt:`;

            const completion = await createNexusTechnicalCompletion({
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                maxOutputTokens: 1024
            });

            const rewrittenPrompt = String(completion?.text || '').trim();
            console.log(`   ✅ Prompt reescrito: "${rewrittenPrompt.substring(0, 50)}..."`);

            return rewrittenPrompt;
        } catch (error) {
            console.error('   ⚠️ Erro ao reescrever prompt:', error.message);
            // Fallback: remover termos problemáticos manualmente
            return originalPrompt
                .replace(/knife|knives|cutting|slicing|blade|sharp|precision tools/gi, 'elegant instruments')
                .replace(/dramatic|intense|aggressive/gi, 'refined')
                + ', peaceful atmosphere, safe for work, professional photography';
        }
    }

    /**
     * Analisa P.E.N.S.E. e decide distribuição
     * @param {Object} simbiose - P.E.N.S.E. completo
     * @param {string} clientId - ID do cliente
     * @returns {Promise<Object>} Análise + decisão + insights
     */
    async analyze(simbiose, clientId) {
        try {
            const startTime = Date.now();

            console.log(`🧠 NEXUS SO iniciando análise (${nexusLLM.provider}:${NEXUS_DEPLOYMENT})...`);
            console.log(`   Cliente: ${clientId}`);

            // Cache apenas para performance (análises idênticas em < 5min)
            const cacheKey = `${clientId}-${JSON.stringify(simbiose).substring(0, 100)}`;
            const cached = this.cache.get(cacheKey);
            if (cached && (Date.now() - cached.timestamp) < 300000) { // 5min
                console.log('⚡ Análise recente encontrada no cache (< 5min)');
                return cached.data;
            }

            // Construir prompt do usuário
            const userPrompt = this._buildUserPrompt(simbiose, clientId);

            // Invocar LLM do Nexus no provider configurado
            const completion = await createNexusChatCompletion({
                messages: [
                    { role: 'system', content: NEXUS_SO_SYSTEM_PROMPT },
                    { role: 'user', content: userPrompt }
                ],
                maxOutputTokens: 8192
            });

            const rawResponse = String(completion?.text || '');

            // Parse do JSON retornado
            let analysis;
            try {
                analysis = JSON.parse(rawResponse);
            } catch (parseError) {
                console.error('❌ Erro ao fazer parse da análise:', parseError?.message || parseError);
                return this._fallbackAnalysis(simbiose, clientId);
            }

            // Adicionar metadata
            analysis.metadata = {
                timestamp: new Date().toISOString(),
                versao_nexus: '2.0',
                model: NEXUS_DEPLOYMENT,
                provider: nexusLLM.provider,
                api: completion?.api || null,
                tempo_analise_ms: Date.now() - startTime
            };

            // Incrementar contador
            this.analysisCount++;

            // Adicionar ao cache (TTL: 5min - apenas para performance)
            this.cache.set(cacheKey, {
                data: analysis,
                timestamp: Date.now()
            });
            setTimeout(() => this.cache.delete(cacheKey), 300000); // 5min

            console.log(`✅ Análise completa em ${analysis.metadata.tempo_analise_ms}ms`);
            console.log(`   Score geral: ${analysis.quality_monitoring?.score_geral || 'N/A'}`);

            return analysis;

        } catch (error) {
            console.error('❌ Erro ao analisar com NEXUS SO:', error.message);

            // Fallback: análise básica sem Sonnet
            return this._fallbackAnalysis(simbiose, clientId);
        }
    }

    /**
     * Gera insights baseado em histórico
     * @param {string} clientId - ID do cliente (opcional)
     * @returns {Promise<Object>} Insights gerais ou por cliente
     */
    async generateInsights(clientId = null) {
        try {
            console.log('💡 NEXUS SO gerando insights...');

            // Buscar histórico de outputs
            // TEMPORARIAMENTE DESABILITADO - MongoDB não configurado no MVP
            const outputs = [];
            // const outputs = clientId
            //     ? await mongodbService.getOutputsByClient(clientId, { limit: 30 })
            //     : await this._getRecentOutputs(30);

            if (outputs.length === 0) {
                return {
                    insights: {
                        padroes_detectados: ['Nenhum dado histórico disponível - Recurso em desenvolvimento'],
                        otimizacoes_sugeridas: ['MongoDB será configurado na próxima fase'],
                        proximos_passos: ['Continuar usando o sistema']
                    }
                };
            }

            // Agregar dados
            const aggregatedData = this._aggregateOutputs(outputs);

            // Construir prompt para insights
            const userPrompt = this._buildInsightsPrompt(aggregatedData, clientId);

            const completion = await createNexusChatCompletion({
                messages: [
                    { role: 'system', content: NEXUS_SO_SYSTEM_PROMPT },
                    { role: 'user', content: userPrompt }
                ],
                maxOutputTokens: 4096
            });

            const raw = String(completion?.text || '').trim();
            const jsonMatch = raw.match(/\{[\s\S]*\}/);
            const insights = JSON.parse(jsonMatch ? jsonMatch[0] : raw);

            console.log(`✅ Insights gerados (${outputs.length} outputs analisados)`);

            return insights;

        } catch (error) {
            console.error('❌ Erro ao gerar insights:', error.message);

            return {
                insights: {
                    padroes_detectados: ['Erro ao analisar histórico'],
                    otimizacoes_sugeridas: ['Verificar logs do sistema'],
                    proximos_passos: ['Tentar novamente mais tarde']
                }
            };
        }
    }

    /**
     * Constrói prompt do usuário para análise
     * @private
     * @param {Object} simbiose - P.E.N.S.E. completo
     * @param {string} clientId - ID do cliente
     * @returns {string} Prompt formatado
     */
    _buildUserPrompt(simbiose, clientId) {
        return `[SIMBIOSE COMPLETO]

Cliente ID: ${clientId}

P.E.N.S.E.:
${JSON.stringify(simbiose, null, 2)}

---

[SUA MISSÃO]

Analise este P.E.N.S.E. completo e retorne JSON estruturado com:

1. **analysis**: Segmento, nicho, complexidade, oportunidades, qualidade_input
2. **distribution_strategy**: Outputs obrigatórios + opcionais (com razão)
3. **quality_monitoring**: 4 métricas (completude, coerência, qualidade_texto, especificidade) + score_geral + alertas + recomendações
4. **insights**: Padrões detectados, otimizações sugeridas, próximos passos

Seja específico e acionável. Retorne APENAS o JSON.`;
    }

    /**
     * Constrói prompt para geração de insights
     * @private
     * @param {Object} aggregatedData - Dados agregados
     * @param {string} clientId - ID do cliente
     * @returns {string} Prompt formatado
     */
    _buildInsightsPrompt(aggregatedData, clientId) {
        return `[DADOS HISTÓRICOS]

${clientId ? `Cliente: ${clientId}` : 'Todos os clientes'}

Outputs analisados: ${aggregatedData.totalOutputs}
Score médio: ${aggregatedData.averageScore}
Segmentos: ${aggregatedData.segments.join(', ')}
Outputs opcionais criados: ${aggregatedData.optionalOutputs}

---

[SUA MISSÃO]

Com base nestes dados históricos, gere insights sobre:

1. **padroes_detectados**: Padrões identificados nos dados
2. **otimizacoes_sugeridas**: Sugestões concretas de otimização
3. **proximos_passos**: Próximos passos recomendados

Retorne APENAS JSON com estrutura:
{
  "insights": {
    "padroes_detectados": ["string"],
    "otimizacoes_sugeridas": ["string"],
    "proximos_passos": ["string"]
  }
}`;
    }

    /**
     * Análise fallback (sem GPT-5)
     * @private
     * @param {Object} simbiose - P.E.N.S.E. completo
     * @param {string} clientId - ID do cliente
     * @returns {Object} Análise básica
     */
    _fallbackAnalysis(simbiose, clientId) {
        console.log('⚠️ Usando análise fallback (sem GPT-5)');

        // Análise básica baseada em regras
        const segmento = this._detectSegment(simbiose);
        const score = this._calculateBasicScore(simbiose);

        return {
            analysis: {
                segmento: segmento,
                nicho: 'Não especificado',
                complexidade: score > 0.8 ? 'low' : score > 0.6 ? 'medium' : 'high',
                oportunidades: [],
                qualidade_input: score
            },
            distribution_strategy: {
                outputs_obrigatorios: [
                    { tipo: 'USER-PENSE', prioridade: 'high', estimativa_tempo: 'instant' },
                    { tipo: 'CRIATIVOS', prioridade: 'high', estimativa_tempo: 'instant' },
                    { tipo: 'TVID-INPUT', prioridade: 'high', estimativa_tempo: 'instant' },
                    { tipo: 'FLUXEN-INPUT', prioridade: 'high', estimativa_tempo: 'instant' }
                ],
                outputs_opcionais: []
            },
            quality_monitoring: {
                metricas: {
                    completude: score,
                    coerencia: score,
                    qualidade_texto: score,
                    especificidade: score
                },
                score_geral: score,
                alertas: score < 0.7 ? ['Score abaixo do padrão'] : [],
                recomendacoes: []
            },
            insights: {
                padroes_detectados: [],
                otimizacoes_sugeridas: [],
                proximos_passos: []
            },
            metadata: {
                timestamp: new Date().toISOString(),
                versao_nexus: '2.0-fallback',
                tempo_analise_ms: 0
            }
        };
    }

    /**
     * Detecta segmento baseado em regras simples
     * @private
     * @param {Object} simbiose - P.E.N.S.E. completo
     * @returns {string} Segmento detectado
     */
    _detectSegment(simbiose) {
        const text = JSON.stringify(simbiose).toLowerCase();

        if (text.includes('e-commerce') || text.includes('loja') || text.includes('venda online')) {
            return 'E-commerce';
        }
        if (text.includes('consultoria') || text.includes('b2b') || text.includes('empresarial')) {
            return 'Consultoria';
        }
        if (text.includes('saas') || text.includes('software') || text.includes('tecnologia')) {
            return 'SaaS';
        }

        return 'Geral';
    }

    /**
     * Calcula score básico
     * @private
     * @param {Object} simbiose - P.E.N.S.E. completo
     * @returns {number} Score 0.0-1.0
     */
    _calculateBasicScore(simbiose) {
        let score = 0.5; // Base

        // Verificar completude
        if (simbiose.pense?.data?.parte_i_carta_magna) score += 0.15;
        if (simbiose.pense?.data?.parte_ii_kit_execucao) score += 0.15;
        if (simbiose.pense?.data?.parte_iii_diretrizes_siah) score += 0.1;

        // Verificar tamanho do conteúdo
        const contentLength = JSON.stringify(simbiose).length;
        if (contentLength > 5000) score += 0.1;

        return Math.min(score, 1.0);
    }

    /**
     * Busca outputs recentes (todos os clientes)
     * @private
     * @param {number} limit - Limite de outputs
     * @returns {Promise<Array>} Array de outputs
     */
    async _getRecentOutputs(limit) {
        // TODO: Implementar busca global quando necessário
        return [];
    }

    /**
     * Agrega dados de outputs
     * @private
     * @param {Array} outputs - Array de outputs
     * @returns {Object} Dados agregados
     */
    _aggregateOutputs(outputs) {
        const scores = outputs
            .map(o => o.nexusAnalysis?.quality_monitoring?.score_geral)
            .filter(s => s !== undefined);

        const segments = outputs
            .map(o => o.nexusAnalysis?.analysis?.segmento)
            .filter(s => s !== undefined);

        return {
            totalOutputs: outputs.length,
            averageScore: scores.length > 0
                ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)
                : 'N/A',
            segments: [...new Set(segments)],
            optionalOutputs: 0 // TODO: Contar outputs opcionais
        };
    }

    /**
     * Gera chatbot playbook usando o LLM do Nexus + RAG de vendas
     * ABSORVEU A FUNÇÃO DA FLUXEN
     * @param {Object} pense - P.E.N.S.E. completo
     * @param {Object} tvid - TVID completo
     * @returns {Promise<Object>} Chatbot config
     */
    async _generateChatbotPlaybook(pense, tvid) {
        try {
            console.log('🤖 NEXUS gerando chatbot playbook...');

            // 1. Consultar RAG de vendas
            const queries = [
                'spin selling',
                'armas persuasao cialdini',
                'conversational design',
                'como fazer amigos carnegie',
                'manifesto siah'
            ];

            const ragContexts = await Promise.all(
                queries.map(q => querySalesRAG(q, 2))
            );
            const ragContext = ragContexts.flat().join('\n\n---\n\n');

            // 2. Extrair dados do P.E.N.S.E.
            const diretrizes = pense.parte_iii_diretrizes_siah?.para_fluxen || {};
            const empresa = pense.posicionamento?.declaracao?.split(',')[0]?.replace('Para empresas que', '').trim() || 'Empresa';
            const publicoAlvo = pense.posicionamento?.publico_alvo || 'Não especificado';
            const promessaCentral = pense.elemento_disruptivo?.promessa_central || '';

            // 3. Construir prompt para o Nexus gerar COPY (schema fixo do Typebot)
            const userPrompt = `[CONTEXTO RAG - BASE DE VENDAS]

${ragContext}

---

[P.E.N.S.E. COMPLETO]

${JSON.stringify(pense, null, 2)}

---

${tvid ? `[TVID]\n\n${JSON.stringify(tvid, null, 2)}\n\n---\n\n` : ''}

[SUA MISSÃO]

Você vai gerar APENAS OS TEXTOS do chatbot de captação (Typebot) usando:
- Metodologia SPIN Selling
- Gatilhos de Cialdini (ético)
- Princípios de Carnegie
- Personalidade baseada nas diretrizes do P.E.N.S.E.

[REQUISITOS CRÍTICOS DE CONVERSA (WEBCHAT) - REGRAS PÉTREAS]
1) Ritmo: no máximo 2 frases por mensagem e 1 pergunta por mensagem.
2) Nunca faça combo de perguntas na mesma mensagem.
3) Estrutura fixa obrigatória:
   - Nome -> Situacao -> WhatsApp -> Problema -> Implicacao -> Necessidade -> Email -> Redirect Instagram.
4) Nome: pedir apenas primeiro nome.
5) WhatsApp: pedir com justificativa de continuidade.
6) Email: pedir somente apos N (necessidade), com justificativa de envio de material.
7) Redirect: o copy deve mencionar redirecionamento para Instagram oficial da empresa ao final.

Retorne APENAS este JSON (sem markdown, sem comentários):
{
  "provider": "typebot",
  "bot_name": "string",
  "company_name": "string",
  "persona_title": "string",
  "tone": "string",
  "copy": {
    "nome_intro": "string",
    "situacao_pergunta": "string",
    "whatsapp_pergunta": "string",
    "problema_pergunta": "string",
    "implicacao_pergunta": "string",
    "necessidade_pergunta": "string",
    "email_pergunta": "string",
    "redirect_url_instagram": "string (opcional)"
  }
}`;

            // 4. Invocar LLM do Nexus (deployment/model configurado)
            console.log(`🤖 Invocando Nexus (${nexusLLM.provider}:${NEXUS_DEPLOYMENT}) para playbook...`);
            const completion = await createNexusChatCompletion({
                messages: [
                    { role: 'system', content: NEXUS_SO_SYSTEM_PROMPT },
                    { role: 'user', content: userPrompt }
                ],
                maxOutputTokens: 8192
            });

            const response = String(completion?.text || '');

            // 5. Parse JSON
            let chatbotConfig;
            try {
                const jsonMatch = response.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    chatbotConfig = JSON.parse(jsonMatch[0]);
                } else {
                    throw new Error('JSON não encontrado');
                }
            } catch (parseError) {
                console.warn('⚠️ Parse falhou. Tentando reparo técnico do JSON com modelo codex...');
                try {
                    const repairPrompt = `Converta o texto abaixo em um JSON VÁLIDO e estritamente no schema informado.

[SCHEMA]
{
  "provider": "typebot",
  "bot_name": "string",
  "company_name": "string",
  "persona_title": "string",
  "tone": "string",
  "copy": {
    "nome_intro": "string",
    "situacao_pergunta": "string",
    "whatsapp_pergunta": "string",
    "problema_pergunta": "string",
    "implicacao_pergunta": "string",
    "necessidade_pergunta": "string",
    "email_pergunta": "string",
    "redirect_url_instagram": "string"
  }
}

[REGRAS]
1) Retorne APENAS JSON válido.
2) Não use markdown.
3) Se faltar campo, complete com texto coerente em português do Brasil.
4) provider deve ser "typebot".

[TEXTO FONTE]
${response}`;

                    const repaired = await createNexusTechnicalCompletion({
                        messages: [
                            { role: 'system', content: 'Você é um reparador técnico de JSON com foco em confiabilidade de produção.' },
                            { role: 'user', content: repairPrompt }
                        ],
                        maxOutputTokens: 4096
                    });
                    const repairedText = String(repaired?.text || '');
                    const repairedMatch = repairedText.match(/\{[\s\S]*\}/);
                    if (repairedMatch) {
                        chatbotConfig = JSON.parse(repairedMatch[0]);
                    } else {
                        throw new Error('JSON reparado não encontrado');
                    }
                } catch (repairError) {
                    console.warn(`⚠️ Reparo técnico de JSON falhou: ${repairError?.message || repairError}`);
                    chatbotConfig = {
                        raw_response: response,
                        note: 'Chatbot gerado mas com problema de parse'
                    };
                }
            }

            console.log('✅ Chatbot playbook gerado');
            return chatbotConfig;

        } catch (error) {
            console.error('❌ Erro ao gerar chatbot:', error.message);
            return {
                error: error.message,
                fallback: true
            };
        }
    }

    /**
     * Normaliza o playbook do chatbot para garantir provider/typebot e copy mínima.
     * Evita o frontend cair em modo inválido quando o parse falha.
     * @private
     */
    async _resolveRedirectInstagram(clientId, pense) {
        const defaultRedirect = process.env.TYPEBOT_DEFAULT_REDIRECT_URL || 'https://instagram.com';
        try {
            if (clientId) {
                const fromStorage = loadClient(clientId);
                const instagram = fromStorage?.client?.client_info?.instagram_url || null;
                if (instagram) return instagram;
            }
        } catch (error) {
            console.warn(`⚠️ [Typebot] Nao foi possivel ler instagram_url do cliente ${clientId}: ${error?.message || error}`);
        }

        const fromPense =
            pense?.cliente?.instagram_url ||
            pense?.instagram_url ||
            pense?.client_info?.instagram_url ||
            null;

        return fromPense || defaultRedirect;
    }

    async _normalizeChatbotConfig(chatbotConfig, clientId, pense) {
        const safe = (chatbotConfig && typeof chatbotConfig === 'object') ? chatbotConfig : {};
        const company =
            safe.company_name ||
            safe.chatbot_config?.empresa ||
            pense?.cliente?.nome_empresa ||
            pense?.nome_empresa ||
            pense?.empresa ||
            clientId ||
            'Empresa';
        const rawBotName = safe.bot_name || safe.chatbot_config?.nome || 'Taila';
        const botName = this._buildUniqueChatbotName(rawBotName, company);

        const redirectUrlInstagram = await this._resolveRedirectInstagram(clientId, pense);

        const fallbackCopy = {
            nome_intro: `Olá! Eu sou ${botName}, concierge da ${company}. Qual o seu primeiro nome?`,
            situacao_pergunta: 'Prazer, {{nome}}. Você possui agência ou trabalha sozinho(a)? Há quanto tempo atua no marketing?',
            whatsapp_pergunta: 'Para não perdermos o contato, qual seu WhatsApp com DDD?',
            problema_pergunta: 'Qual o principal desafio que você precisa resolver no seu marketing agora?',
            implicacao_pergunta: 'E quais consequências esse desafio traz para sua vida e para o seu negócio?',
            necessidade_pergunta: 'Se esse desafio deixasse de existir, como seria sua vida e seu negócio?',
            email_pergunta: 'Perfeito. Qual o seu melhor e-mail para eu te enviar os próximos passos?',
            redirect_url_instagram: redirectUrlInstagram
        };

        const provider = String(safe.provider || 'typebot').toLowerCase();

        return {
            provider: provider || 'typebot',
            bot_name: botName,
            company_name: company,
            persona_title: safe.persona_title || safe.chatbot_config?.cargo || 'Concierge Digital',
            tone: safe.tone || 'consultivo, direto e cordial',
            copy: {
                ...fallbackCopy,
                ...(safe.copy || {}),
                email_pergunta:
                    safe?.copy?.email_pergunta ||
                    safe?.copy?.finalizacao_2 ||
                    fallbackCopy.email_pergunta,
                redirect_url_instagram:
                    safe?.copy?.redirect_url_instagram ||
                    safe?.copy?.redirect_url ||
                    redirectUrlInstagram
            },
            typebot_overrides:
                safe?.typebot_overrides && typeof safe.typebot_overrides === 'object'
                    ? safe.typebot_overrides
                    : undefined,
            _fallback: !safe.copy || safe.fallback || safe.raw_response ? true : false
        };
    }

    _buildUniqueChatbotName(rawName, companyName) {
        const base = String(rawName || 'Taila').replace(/\s+/g, ' ').trim() || 'Taila';
        const company = String(companyName || '').replace(/\s+/g, ' ').trim();
        if (!company) return base;

        const companyTag = company
            .split(/\s+/)
            .slice(0, 3)
            .join(' ')
            .trim();

        if (!companyTag) return base;
        if (base.toLowerCase().includes(companyTag.toLowerCase())) return base;

        const composed = `${base} - ${companyTag}`;
        return composed.length > 56 ? `${composed.slice(0, 53).trim()}...` : composed;
    }

    _buildTaskbotActionLabel(chatbotName) {
        const name = String(chatbotName || '').replace(/\s+/g, ' ').trim();
        if (!name) return 'Acionar Taskbot';

        const compactName = name.length > 36 ? `${name.slice(0, 33).trim()}...` : name;
        return `Acionar ${compactName}`;
    }

    _resolveTypebotDefaultAvatarUrl() {
        const configured = String(
            process.env.TYPEBOT_DEFAULT_AVATAR_URL ||
            process.env.TYPEBOT_FALLBACK_AVATAR_URL ||
            ''
        ).trim();
        if (configured) return configured;

        return 'https://storage.taskdun.com.br/typebot/public/workspaces/cmluc6pa80000mi23qoo5vllx/typebots/cmluc75jb0004mi23tw9n3med/hostAvatar?v=1771595079486';
    }

    _resolvePublicApiBaseUrl() {
        const candidates = [
            process.env.TYPEBOT_ASSETS_BASE_URL,
            process.env.PUBLIC_API_BASE_URL,
            process.env.API_PUBLIC_BASE_URL,
            process.env.TYPEBOT_LEADS_WEBHOOK_BASE_URL,
            'https://api.taskdun.com.br'
        ];

        for (const candidate of candidates) {
            const value = String(candidate || '').trim();
            if (value) return value.replace(/\/+$/, '');
        }

        return 'https://api.taskdun.com.br';
    }

    _toAbsoluteUrl(rawUrl) {
        const value = String(rawUrl || '').trim();
        if (!value) return null;
        if (/^https?:\/\//i.test(value)) return value;

        const base = this._resolvePublicApiBaseUrl();
        if (value.startsWith('/')) return `${base}${value}`;
        return `${base}/${value}`;
    }

    _toTaskPageAssetUrl(rawUrl) {
        const value = String(rawUrl || '').trim();
        if (!value) return null;
        if (/^https?:\/\//i.test(value)) {
            try {
                const parsed = new URL(value);
                // Em preview local, preferimos usar o path do asset da própria API.
                if (parsed.pathname && /^\/api\/images\//i.test(parsed.pathname)) {
                    return parsed.pathname;
                }
            } catch {
                // keep original URL
            }
            return value;
        }
        if (value.startsWith('/')) return value;
        return `/${value.replace(/^\/+/, '')}`;
    }

    async _resolveTaskPagesLogoUrl(clientId, penseData = {}, tvidData = {}) {
        const explicitLogo = this._pickFirstNonEmptyString(
            penseData?.task_pages?.logo_url,
            penseData?.task_pages?.logoUrl,
            tvidData?.parte_v_task_pages_design_system?.logo_url,
            tvidData?.parte_v_task_pages_design_system?.logoUrl,
            tvidData?.task_pages_design_system?.logo_url,
            tvidData?.task_pages_design_system?.logoUrl
        );

        const normalizedExplicit = this._toTaskPageAssetUrl(explicitLogo);
        if (normalizedExplicit) return normalizedExplicit;

        try {
            const loaded = loadClient(clientId);
            if (loaded?.success && loaded?.client) {
                const client = loaded.client;
                const clientLogo = this._pickFirstNonEmptyString(
                    client?.client_info?.logo_url,
                    client?.client_info?.logoUrl,
                    client?.client_info?.logo,
                    client?.logo_url,
                    client?.logoUrl,
                    client?.logo
                );
                const normalizedClientLogo = this._toTaskPageAssetUrl(clientLogo);
                if (normalizedClientLogo) return normalizedClientLogo;
            }
        } catch (error) {
            console.warn(`⚠️ [Task Pages] Não foi possível resolver logo do cliente ${clientId}: ${error?.message || error}`);
        }

        // Fallback: usar o avatar salvo do Typebot do cliente como logo, quando existir.
        try {
            const safeClientSegment = this._sanitizePathSegment(clientId, 'client');
            const typebotLogoDir = path.join(process.cwd(), 'data', 'generated-images', safeClientSegment, 'typebot');
            const files = await fs.readdir(typebotLogoDir);
            const imageFiles = files.filter((name) => /\.(png|jpe?g|webp|gif)$/i.test(name));
            if (imageFiles.length > 0) {
                const stats = await Promise.all(
                    imageFiles.map(async (name) => {
                        const filePath = path.join(typebotLogoDir, name);
                        const fileStat = await fs.stat(filePath);
                        return { name, mtimeMs: fileStat.mtimeMs };
                    })
                );
                stats.sort((a, b) => b.mtimeMs - a.mtimeMs);
                const latest = stats[0]?.name;
                if (latest) {
                    return `/api/images/${encodeURIComponent(safeClientSegment)}/typebot/${encodeURIComponent(latest)}`;
                }
            }
        } catch {
            // Sem logo de fallback
        }

        return '';
    }

    _normalizeTaskbotMode(modeCandidate = '') {
        const normalized = String(modeCandidate || '')
            .trim()
            .toLowerCase();

        if (['bubble', 'inline', 'both'].includes(normalized)) {
            return normalized;
        }

        if (['bibble', 'bolha'].includes(normalized)) {
            return 'bubble';
        }

        return 'inline';
    }

    async _resolveTaskPagesTaskbotMode(clientId, penseData = {}, tvidData = {}) {
        const explicitMode = this._pickFirstNonEmptyString(
            penseData?.task_pages?.taskbot_mode,
            penseData?.task_pages?.taskbotMode,
            penseData?.task_pages?.chatbot_mode,
            penseData?.task_pages?.chatbotMode,
            tvidData?.parte_v_task_pages_design_system?.taskbot_mode,
            tvidData?.parte_v_task_pages_design_system?.taskbotMode,
            tvidData?.parte_v_task_pages_design_system?.chatbot_mode,
            tvidData?.parte_v_task_pages_design_system?.chatbotMode,
            tvidData?.task_pages_design_system?.taskbot_mode,
            tvidData?.task_pages_design_system?.taskbotMode,
            tvidData?.task_pages_design_system?.chatbot_mode,
            tvidData?.task_pages_design_system?.chatbotMode
        );

        if (explicitMode) return this._normalizeTaskbotMode(explicitMode);

        try {
            const loaded = loadClient(clientId);
            if (loaded?.success && loaded?.client) {
                const client = loaded.client;
                const clientMode = this._pickFirstNonEmptyString(
                    client?.client_info?.taskbot_mode,
                    client?.client_info?.taskbotMode,
                    client?.client_info?.task_pages_taskbot_mode,
                    client?.client_info?.taskPagesTaskbotMode,
                    client?.client_info?.chatbot_mode,
                    client?.client_info?.chatbotMode
                );
                if (clientMode) return this._normalizeTaskbotMode(clientMode);
            }
        } catch (error) {
            console.warn(`⚠️ [Task Pages] Não foi possível resolver taskbot_mode do cliente ${clientId}: ${error?.message || error}`);
        }

        return 'inline';
    }

    _extractTypebotInstallFromViewerUrl(chatbotUrl = '') {
        const raw = String(chatbotUrl || '').trim();
        if (!raw) return null;

        try {
            const parsed = new URL(raw);
            const pathname = String(parsed.pathname || '')
                .replace(/^\/+|\/+$/g, '');
            const publicId = pathname.split('/')[0] || '';
            if (!publicId) return null;
            return {
                publicId,
                apiHost: `${parsed.protocol}//${parsed.host}`
            };
        } catch {
            return null;
        }
    }

    _sanitizePathSegment(rawValue, fallback = 'item') {
        const normalized = String(rawValue || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
        const safe = normalized
            .replace(/[\\/]+/g, '-')
            .replace(/\.\.+/g, '.')
            .replace(/[^A-Za-z0-9._-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 120);

        if (!safe || safe === '.' || safe === '..') return fallback;
        return safe;
    }

    _deepMergeObjects(base, patch) {
        const output = (base && typeof base === 'object' && !Array.isArray(base))
            ? { ...base }
            : {};

        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return output;

        for (const [key, value] of Object.entries(patch)) {
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                output[key] = this._deepMergeObjects(output[key], value);
            } else {
                output[key] = value;
            }
        }

        return output;
    }

    _findFirstAvatarUrlInObject(root) {
        const queue = [root];
        const visited = new Set();
        const maxNodes = 2000;
        let processed = 0;

        while (queue.length > 0 && processed < maxNodes) {
            const node = queue.shift();
            processed += 1;
            if (!node || typeof node !== 'object') continue;
            if (visited.has(node)) continue;
            visited.add(node);

            if (Array.isArray(node)) {
                for (const item of node) {
                    if (item && typeof item === 'object') queue.push(item);
                }
                continue;
            }

            const nodeKeys = Object.keys(node);
            const hasAvatarHint = nodeKeys.some((k) => /avatar/i.test(String(k)));
            if (hasAvatarHint) {
                const candidates = [
                    node.avatar_url,
                    node.avatarUrl,
                    node.imagem_url,
                    node.image_url,
                    node.url,
                    node.hostAvatar
                ];
                for (const candidate of candidates) {
                    const absolute = this._toAbsoluteUrl(candidate);
                    if (absolute) return absolute;
                }
            }

            for (const value of Object.values(node)) {
                if (value && typeof value === 'object') queue.push(value);
            }
        }

        return null;
    }

    _resolveAvatarUrlFromSavedImages(savedImages = []) {
        if (!Array.isArray(savedImages) || savedImages.length === 0) return null;

        const avatarImage = savedImages.find((img) => {
            if (!img || img.status !== 'saved') return false;
            const key = `${img.card || ''} ${img.name || ''} ${img.headline || ''}`.toLowerCase();
            return /avatar|hostavatar|chatbot/.test(key);
        });

        return this._toAbsoluteUrl(avatarImage?.url);
    }

    _resolveTypebotAvatarUrl(tvidRaw, savedImages = []) {
        const fromSavedImages = this._resolveAvatarUrlFromSavedImages(savedImages);
        if (fromSavedImages) return fromSavedImages;

        const fromTVID = this._findFirstAvatarUrlInObject(tvidRaw);
        if (fromTVID) return fromTVID;

        return this._resolveTypebotDefaultAvatarUrl();
    }

    _resolveLeadsWebhookUrl() {
        const explicit = String(process.env.TYPEBOT_LEADS_WEBHOOK_URL || '').trim();
        if (explicit) return explicit;

        const base = String(process.env.TYPEBOT_LEADS_WEBHOOK_BASE_URL || 'https://api.taskdun.com.br')
            .replace(/\/+$/, '');
        return `${base}/api/leads/typebot/webhook`;
    }

    _resolveLeadsDefaultVariant() {
        return String(process.env.TYPEBOT_LEADS_DEFAULT_VARIANT || 'A').trim() || 'A';
    }

    _resolveCampaignName(clientId, ownerCompanyName) {
        const company = String(ownerCompanyName || '').trim();
        if (!company) return String(clientId || 'taskdun_campaign');

        return company
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 80) || String(clientId || 'taskdun_campaign');
    }

    _resolveTypebotLeadsWebhookContext(clientId) {
        const ctx = {
            url: this._resolveLeadsWebhookUrl(),
            token: null,
            ownerUserId: null,
            ownerCompanyName: null,
            campaign: String(clientId || 'taskdun_campaign'),
            variant: this._resolveLeadsDefaultVariant()
        };

        try {
            const loaded = loadClient(clientId);
            if (loaded?.success && loaded?.client) {
                ctx.ownerUserId = loaded.client.owner_id || null;
                ctx.ownerCompanyName = loaded.client.owner_company_name || null;
            }

            let ownerUser = ctx.ownerUserId ? findUserById(ctx.ownerUserId) : null;
            if (!ownerUser && ctx.ownerCompanyName) {
                ownerUser = findTaskdunnerByCompanyName(ctx.ownerCompanyName);
            }

            if (ownerUser?.id) {
                ctx.ownerUserId = ownerUser.id;
                ctx.ownerCompanyName = ownerUser.company_name || ctx.ownerCompanyName || null;

                const ensured = ensureLeadsWebhookTokenForUser(ownerUser.id);
                if (ensured?.success && ensured.token) {
                    ctx.token = ensured.token;
                }
            }
        } catch (error) {
            console.warn(`⚠️ [Typebot] Não foi possível resolver contexto de webhook para ${clientId}: ${error?.message || error}`);
        }

        if (!ctx.token) {
            const fallbackToken = String(
                process.env.TYPEBOT_LEADS_WEBHOOK_TOKEN || process.env.LEADS_WEBHOOK_TOKEN || ''
            ).trim();
            if (fallbackToken) ctx.token = fallbackToken;
        }

        ctx.campaign = this._resolveCampaignName(clientId, ctx.ownerCompanyName);
        return ctx;
    }

    _buildAssistantInstructionsFromConfig(chatbotConfig, companyName = 'Empresa') {
        const copy = chatbotConfig?.copy || {};
        const tone = chatbotConfig?.tone || 'consultivo, direto e cordial';
        const persona = chatbotConfig?.persona_title || 'Concierge Digital';
        return `Você é ${persona} da ${companyName}. Atenda em português do Brasil com tom ${tone}.
Fluxo de qualificação:
1) Nome
2) Situação
3) WhatsApp
4) Problema
5) Implicação
6) Necessidade
7) E-mail

Use as mensagens base:
- nome_intro: ${copy.nome_intro || ''}
- situacao_pergunta: ${copy.situacao_pergunta || ''}
- whatsapp_pergunta: ${copy.whatsapp_pergunta || ''}
- problema_pergunta: ${copy.problema_pergunta || ''}
- implicacao_pergunta: ${copy.implicacao_pergunta || ''}
- necessidade_pergunta: ${copy.necessidade_pergunta || ''}
- email_pergunta: ${copy.email_pergunta || ''}`;
    }

    /**
     * Cria e configura um Assistant no provider configurado (OpenAI).
     * Mantém nome legado para compatibilidade com chamadas antigas.
     * @private
     * @param {Object} chatbotConfig - Configuração gerada pelo Nexus
     * @param {string} clientId - Identificador do cliente para nomear o agente
     * @returns {Promise<Object>} Dados do Assistant criado (id, thread_id)
     */
    async _createAssistant(chatbotConfig, clientId) {
        const enableAssistants = String(
            process.env.ENABLE_ASSISTANT_CREATION ||
            ''
        ).toLowerCase() === 'true';

        if (!enableAssistants) {
            console.log('🚧 Criação de Assistants desabilitada (ENABLE_ASSISTANT_CREATION!=true)');
            return { status: 'skipped', reason: 'disabled_by_config' };
        }

        try {
            console.log(`🤖 Iniciando criação do Assistant (${assistantsLLM.provider}) para: ${clientId}...`);

            const assistantName = `[TASKDUN] ${chatbotConfig?.bot_name || chatbotConfig?.chatbot_config?.nome || 'Consultor IA'} - ${clientId}`;
            const instructions = String(
                chatbotConfig?.system_prompt ||
                chatbotConfig?.instructions ||
                this._buildAssistantInstructionsFromConfig(chatbotConfig, chatbotConfig?.company_name || clientId)
            ).trim();

            if (!instructions) {
                throw new Error('Chatbot Config incompleto: instruções ausentes');
            }

            const assistant = await assistantsMgmtClient.beta.assistants.create({
                name: assistantName,
                instructions,
                model: ASSISTANT_MODEL
            });

            console.log(`✅ Assistant criado com sucesso! ID: ${assistant.id}`);
            const thread = await assistantsMgmtClient.beta.threads.create();

            return {
                status: 'created',
                provider: assistantsLLM.provider,
                assistant_id: assistant.id,
                thread_id: thread.id,
                model_used: assistant.model || ASSISTANT_MODEL,
                created_at: new Date().toISOString()
            };

        } catch (error) {
            console.error(`❌ Erro ao criar Assistant (${assistantsLLM.provider}):`, error.message);
            return {
                status: 'error',
                provider: assistantsLLM.provider,
                error: error.message,
                note: 'Verifique chave/permissões do provider e suporte a Assistants'
            };
        }
    }

    /**
     * Provisiona Typebot (clona template e publica)
     * @private
     */
    async _provisionTypebot(chatbotCopy, clientId) {
        const enabled = String(process.env.ENABLE_TYPEBOT_PROVISIONING || 'true').toLowerCase() !== 'false';
        if (!enabled) {
            console.log('🚧 [Typebot] Provisionamento desabilitado (ENABLE_TYPEBOT_PROVISIONING=false)');
            return { status: 'skipped', reason: 'disabled_by_config' };
        }

        const templateId =
            process.env.TYPEBOT_TEMPLATE_ID ||
            process.env.TYPEBOT_TEMPLATE_PUBLIC_ID ||
            process.env.TYPEBOT_TEMPLATE_SLUG ||
            '';
        const workspaceId =
            process.env.TYPEBOT_WORKSPACE_ID ||
            process.env.TYPEBOT_WORKSPACE ||
            '';
        const apiToken =
            process.env.TYPEBOT_API_TOKEN ||
            process.env.TYPEBOT_TOKEN ||
            process.env.TYPEBOT_BEARER_TOKEN ||
            '';

        const hasRealValue = (value) => {
            const raw = String(value || '').trim();
            if (!raw) return false;
            const upper = raw.toUpperCase();
            if (upper.includes('COLE_') || upper.includes('SUA_CHAVE') || upper.includes('SEU_') || upper.includes('AQUI')) return false;
            if (upper.includes('PASTE_') || upper.includes('CHANGEME') || upper.includes('YOUR_')) return false;
            return true;
        };

        const templateReady = hasRealValue(templateId);
        const workspaceReady = hasRealValue(workspaceId);
        const tokenReady = hasRealValue(apiToken);

        // Diagnóstico de variáveis de ambiente
        console.log('🔧 [Typebot] Diagnóstico de configuração:');
        console.log(`   TYPEBOT_TEMPLATE_ID: ${templateReady ? '✅ configurado' : '❌ ausente/placeholder'}`);
        console.log(`   TYPEBOT_WORKSPACE_ID: ${workspaceReady ? '✅ configurado' : '❌ ausente/placeholder'}`);
        console.log(`   TYPEBOT_API_TOKEN: ${tokenReady ? '✅ configurado' : '❌ ausente/placeholder'}`);
        console.log(`   TYPEBOT_BASE_URL: ${process.env.TYPEBOT_BASE_URL || '(default: https://typebot.taskdun.com.br)'}`);

        if (!templateReady) {
            const msg = 'TYPEBOT_TEMPLATE_ID não configurado (ou ainda com placeholder) no .env';
            console.error(`❌ [Typebot] ${msg}`);
            return { status: 'error', error: msg, diagnostic: 'missing_env', missing_fields: ['TYPEBOT_TEMPLATE_ID'] };
        }
        if (!workspaceReady) {
            const msg = 'TYPEBOT_WORKSPACE_ID não configurado (ou ainda com placeholder) no .env';
            console.error(`❌ [Typebot] ${msg}`);
            return { status: 'error', error: msg, diagnostic: 'missing_env', missing_fields: ['TYPEBOT_WORKSPACE_ID'] };
        }
        if (!tokenReady) {
            const msg = 'TYPEBOT_API_TOKEN não configurado (ou ainda com placeholder) no .env';
            console.error(`❌ [Typebot] ${msg}`);
            return { status: 'error', error: msg, diagnostic: 'missing_env', missing_fields: ['TYPEBOT_API_TOKEN'] };
        }

        const name = chatbotCopy?.bot_name ? `${chatbotCopy.bot_name} - ${clientId}` : `Taskbot - ${clientId}`;
        const copy = chatbotCopy?.copy || {};
        const webhookContext = this._resolveTypebotLeadsWebhookContext(clientId);

        console.log(`🤖 [Typebot] Provisionando bot: "${name}"`);
        console.log(`   Template: ${templateId}`);
        console.log(`   Workspace: ${workspaceId}`);
        console.log(`   Copy keys: ${Object.keys(copy).join(', ')}`);
        console.log(`   Leads webhook URL: ${webhookContext.url}`);
        console.log(`   Leads webhook token: ${webhookContext.token ? '✅ definido' : '⚠️ ausente'}`);
        console.log(`   Owner N2: ${webhookContext.ownerUserId || webhookContext.ownerCompanyName || 'não resolvido'}`);

        const result = await createTypebotFromTemplate({
            templateId,
            workspaceId,
            patches: {
                name,
                nomeIntro: copy.nome_intro,
                situacaoPergunta: copy.situacao_pergunta,
                whatsappPergunta: copy.whatsapp_pergunta,
                problemaPergunta: copy.problema_pergunta,
                implicacaoPergunta: copy.implicacao_pergunta,
                necessidadePergunta: copy.necessidade_pergunta,
                emailPergunta: copy.email_pergunta,
                redirectUrlInstagram: copy.redirect_url_instagram,
                redirectUrl: copy.redirect_url_instagram || copy.redirect_url,
                webhook: {
                    url: webhookContext.url,
                    token: webhookContext.token,
                    method: 'POST',
                    campaign: webhookContext.campaign,
                    variant: webhookContext.variant,
                    ownerUserId: webhookContext.ownerUserId,
                    ownerCompanyName: webhookContext.ownerCompanyName,
                    headers: webhookContext.token
                        ? { 'x-taskdun-webhook-token': webhookContext.token }
                        : {},
                    body: {
                        campaign: webhookContext.campaign,
                        variant: webhookContext.variant,
                        ownerUserId: webhookContext.ownerUserId,
                        ownerCompanyName: webhookContext.ownerCompanyName
                    }
                },
                typebotOverrides: chatbotCopy?.typebot_overrides
            }
        });

        console.log(`✅ [Typebot] Bot provisionado com sucesso!`);
        console.log(`   typebotId: ${result.typebotId}`);
        console.log(`   publicId: ${result.publicId}`);
        console.log(`   viewerUrl: ${result.viewerUrl}`);
        console.log(`   editorUrl: ${result.editorUrl}`);

        return {
            status: 'created',
            ...result,
            webhook: {
                configured: Boolean(webhookContext.url && webhookContext.token),
                url: webhookContext.url,
                hasToken: Boolean(webhookContext.token),
                ownerUserId: webhookContext.ownerUserId,
                ownerCompanyName: webhookContext.ownerCompanyName,
                campaign: webhookContext.campaign,
                variant: webhookContext.variant
            }
        };
    }

    /**
     * Helper: Busca recursiva por chave aproximada (Fuzzy Search)
     * @private
     */
    _smartFind(obj, keywords) {
        if (!obj || typeof obj !== 'object') return null;

        // 1. Busca direta (Breadth First)
        const keys = Object.keys(obj);
        for (const key of keys) {
            const lowerKey = key.toLowerCase();
            // Verifica se alguma keyword bate
            for (const keyword of keywords) {
                if (lowerKey.includes(keyword.toLowerCase())) {
                    return obj[key];
                }
            }
        }

        // 2. Busca profunda (Depth First)
        for (const key of keys) {
            const res = this._smartFind(obj[key], keywords);
            if (res) return res;
        }

        return null;
    }

    /**
     * Formata P.E.N.S.E. para formato playbook completo (Smart Version)
     * @private
     */
    _formatPensePlaybook(pense) {
        console.log('🐞 DEBUG: Smart Formatting PENSE...');
        console.log('🐞 DEBUG: PENSE keys:', Object.keys(pense || {}));

        // Detectar estrutura do Dunner: pode ter diferentes formatos
        // Formato 1: parte_I_carta_magna (flat)
        // Formato 2: parte_I.carta_magna (aninhado)
        let cartaMagna = pense.parte_I_carta_magna ||
            pense.parte_i_carta_magna ||
            pense['parte-i-carta-magna'] ||
            {};

        // Formato aninhado: parte_I.carta_magna
        if (!cartaMagna.manifesto_marca && pense.parte_I && pense.parte_I.carta_magna) {
            cartaMagna = pense.parte_I.carta_magna;
            console.log('🐞 DEBUG: Usando estrutura aninhada parte_I.carta_magna');
        }

        // Fallback: busca inteligente
        if (!cartaMagna.manifesto_marca) {
            cartaMagna = this._smartFind(pense, ['carta_magna', 'parte_i', 'parte_1']) || {};
        }

        // Define keywords para cada campo - buscar tanto no pense quanto em cartaMagna
        const manifestoRaw = cartaMagna.manifesto_marca ||
            this._smartFind(pense, ['manifesto', 'carta_magna', 'brand_manifesto']) || "";
        const elementoRaw = cartaMagna.elemento_disruptivo ||
            this._smartFind(pense, ['disruptivo', 'elemento_disruptivo', 'big_idea']) || "";
        const mercadoRaw = cartaMagna.analise_mercado ||
            this._smartFind(pense, ['mercado', 'analise_mercado', 'concorrencia']) || {};

        console.log('🐞 DEBUG: mercadoRaw:', JSON.stringify(mercadoRaw));

        // Buscar kit execução - Formato flat e aninhado
        let kitExecucao = pense.parte_II_kit_execucao_criativa ||
            pense.parte_ii_kit_execucao ||
            pense['parte-ii-kit-execucao'] ||
            {};

        // Formato aninhado: parte_II.kit_execucao_criativa
        if (!kitExecucao.roteiro_video && pense.parte_II && pense.parte_II.kit_execucao_criativa) {
            kitExecucao = pense.parte_II.kit_execucao_criativa;
            console.log('🐞 DEBUG: Usando estrutura aninhada parte_II.kit_execucao_criativa');
        }

        const roteiro = kitExecucao.roteiro_video || this._smartFind(pense, ['roteiro', 'video', 'script']) || {};
        const cards = kitExecucao.cards_redes_sociais || this._smartFind(pense, ['cards', 'social_media', 'postagens']) || [];

        // Buscar diretrizes SIAH - Formato flat e aninhado
        let diretrizes = pense.parte_III_diretrizes_SIAH ||
            pense.parte_iii_diretrizes_siah ||
            {};

        // Formato aninhado: parte_III.diretrizes_SIAH
        if (!diretrizes.taskelangelo && pense.parte_III && pense.parte_III.diretrizes_SIAH) {
            diretrizes = pense.parte_III.diretrizes_SIAH;
            console.log('🐞 DEBUG: Usando estrutura aninhada parte_III.diretrizes_SIAH');
        }

        const taskelangelo = diretrizes.taskelangelo || this._smartFind(pense, ['taskelangelo', 'visual', 'designer']) || {};
        const nexus = diretrizes.nexus || this._smartFind(pense, ['nexus', 'fluxen', 'chatbot']) || {};

        // Extract manifesto_marca - handle both string and object formats
        let manifesto = '';
        let elementoDisruptivo = '';
        let oceanoVermelho = '';
        let oceanoAzul = '';

        if (typeof manifestoRaw === 'object') {
            // Dunner returned structured object like {1_1_manifesto_marca, 1_2_elemento_disruptivo, 1_3_analise_mercado}
            manifesto = manifestoRaw['1_1_manifesto_marca'] ||
                manifestoRaw['1.1_manifesto_marca'] ||
                manifestoRaw.manifesto_marca ||
                manifestoRaw.manifesto || '';

            // Extract ED from within manifesto object if present
            const edObj = manifestoRaw['1_2_elemento_disruptivo'] || manifestoRaw['1.2_elemento_disruptivo'];
            if (edObj && typeof edObj === 'object') {
                elementoDisruptivo = edObj.descricao || edObj.nome || '';
            } else if (typeof edObj === 'string') {
                elementoDisruptivo = edObj;
            }

            // Extract oceanos from within manifesto object if present
            const amObj = manifestoRaw['1_3_analise_mercado'] || manifestoRaw['1.3_analise_mercado'];
            if (amObj && typeof amObj === 'object') {
                oceanoVermelho = amObj.oceano_vermelho || '';
                oceanoAzul = amObj.oceano_azul || '';
            }
        } else {
            manifesto = manifestoRaw;
        }

        // Fallback: use top-level elemento_disruptivo if not found in manifesto object
        if (!elementoDisruptivo) {
            if (typeof elementoRaw === 'object') {
                elementoDisruptivo = elementoRaw.descricao || elementoRaw.nome || '';
            } else {
                elementoDisruptivo = elementoRaw;
            }
        }

        // Fallback: use top-level analise_mercado for oceanos if not found
        if (!oceanoVermelho && mercadoRaw && typeof mercadoRaw === 'object') {
            const ov = mercadoRaw.oceano_vermelho;
            const oa = mercadoRaw.oceano_azul;

            // Handle multiple formats: string, object {descricao}, object {chamada, descricao}
            if (typeof ov === 'object' && ov) {
                oceanoVermelho = ov.descricao || ov.chamada || JSON.stringify(ov);
            } else if (typeof ov === 'string' && ov) {
                oceanoVermelho = ov;
            }

            if (typeof oa === 'object' && oa) {
                oceanoAzul = oa.descricao || oa.slogan || oa.chamada || JSON.stringify(oa);
            } else if (typeof oa === 'string' && oa) {
                oceanoAzul = oa;
            }
        }

        return {
            parte_i_carta_magna: {
                manifesto_marca: manifesto,
                elemento_disruptivo: elementoDisruptivo,
                analise_mercado: {
                    oceano_vermelho: oceanoVermelho,
                    oceano_azul: oceanoAzul
                }
            },
            parte_ii_kit_execucao: {
                roteiro_video: roteiro,
                cards_redes_sociais: cards
            },
            parte_iii_diretrizes_siah: {
                para_taskelangelo: taskelangelo,
                para_nexus: nexus
            }
        };
    }

    /**
     * Formata TVID para formato playbook completo (Smart Version)
     * @private
     */
    _formatTVIDPlaybook(tvid) {
        console.log('🐞 DEBUG: Smart Formatting TVID...');

        // Priority 1: Direct access to parte_i_filosofia_visual if Taskelangelo generated it
        const filosofiaVisual = tvid.parte_i_filosofia_visual || {};

        // Priority 2: Check if 'tvid' container exists (as shown in Taskelangelo prompt example)
        const tvidContainer = tvid.tvid || {};

        // Priority 3: Smart search as fallback
        const conceito = filosofiaVisual.conceito_central ? filosofiaVisual :
            tvidContainer.conceito_central ? tvidContainer :
                (this._smartFind(tvid, ['conceito', 'filosofia', 'concept']) || {});
        const paleta = tvid.parte_ii_pilares_identidade?.paleta_cores || this._smartFind(tvid, ['paleta', 'cores', 'colors']) || {};
        const tipografia = tvid.parte_ii_pilares_identidade?.tipografia || this._smartFind(tvid, ['tipografia', 'fontes', 'typography']) || {};
        const layout = tvid.parte_iii_arquitetura_experiencia?.principios_layout || this._smartFind(tvid, ['layout', 'grid', 'diagramacao']) || {};
        const componentes = tvid.parte_iii_arquitetura_experiencia?.componentes || this._smartFind(tvid, ['componentes', 'ui', 'interface']) || {};
        const prompts = this._extractPromptsArray(tvid);

        const toText = (value) => {
            if (typeof value === 'string' && value.trim()) return value.trim();
            if (typeof value === 'number' && Number.isFinite(value)) return String(value);
            if (value && typeof value === 'object') {
                const candidates = [
                    value?.conceito_central,
                    value?.metafora_visual,
                    value?.nome,
                    value?.titulo,
                    value?.descricao,
                    value?.description,
                    value?.resumo,
                    value?.texto
                ];
                for (const item of candidates) {
                    if (typeof item === 'string' && item.trim()) return item.trim();
                }
                if (typeof value?.nome === 'string' && typeof value?.descricao === 'string') {
                    return `${value.nome.trim()}: ${value.descricao.trim()}`.trim();
                }
            }
            return '';
        };

        const isWeakText = (text) => {
            const raw = String(text || '').trim();
            if (!raw) return true;
            const value = raw.toLowerCase();
            return (
                value.includes('em desenvolvimento') ||
                value.includes('sendo definida') ||
                value.includes('visual em processamento') ||
                value === 'conceito identificado'
            );
        };

        // compactText: apenas normaliza whitespace, sem truncar — o conceito vai inteiro pro PDF/LP
        const compactText = (text) => {
            return String(text || '').replace(/\s+/g, ' ').trim();
        };

        // Extract conceito_central and metafora_visual with multiple fallbacks
        let conceitoCentral = toText(
            filosofiaVisual.conceito_central ||
            tvidContainer.conceito_central ||
            conceito.conceito_central ||
            conceito.nome
        );
        let metaforaVisual = toText(
            filosofiaVisual.metafora_visual ||
            tvidContainer.metafora_visual ||
            conceito.metafora_visual ||
            conceito.metafora
        );

        if (isWeakText(conceitoCentral)) {
            conceitoCentral = toText(
                this._smartFind(tvid, ['elemento_disruptivo', 'big_idea', 'disruptivo', 'mecanismo']) ||
                this._smartFind(tvid, ['conceito', 'filosofia'])
            );
        }

        if (isWeakText(metaforaVisual)) {
            metaforaVisual = toText(
                this._smartFind(tvid, ['metafora_visual', 'metafora']) ||
                this._smartFind(tvid, ['direcao_arte', 'arquetipo_visual'])
            );
        }

        // Only use placeholder if truly empty (not if there's real content)
        if (isWeakText(conceitoCentral)) {
            conceitoCentral = 'Direção visual de alta conversão alinhada ao posicionamento da marca.';
        }
        if (isWeakText(metaforaVisual)) {
            metaforaVisual = 'Sistema visual de precisão, clareza e autoridade para conduzir a leitura até o CTA.';
        }

        return {
            parte_i_filosofia_visual: {
                conceito_central: compactText(conceitoCentral),
                metafora_visual: compactText(metaforaVisual)
            },
            parte_ii_pilares_identidade: {
                paleta_cores: paleta,
                tipografia: tipografia
            },
            parte_iii_arquitetura_experiencia: {
                principios_layout: layout,
                componentes: componentes
            },
            parte_iv_criativos: {
                prompts_ia: prompts
            }
        };
    }

    _pickFirstNonEmptyString(...values) {
        for (const value of values) {
            if (typeof value === 'string' && value.trim()) return value.trim();
            if (typeof value === 'number' && Number.isFinite(value)) return String(value);
        }
        return '';
    }

    _normalizeStringList(value) {
        if (Array.isArray(value)) {
            return value
                .map((item) => String(item || '').trim())
                .filter(Boolean);
        }
        if (value && typeof value === 'object') {
            return Object.values(value)
                .map((item) => String(item || '').trim())
                .filter(Boolean);
        }
        if (typeof value === 'string' && value.trim()) {
            return [value.trim()];
        }
        return [];
    }

    _escapeHtml(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    _extractTaskPagesCopy(penseData = {}, companyName = 'Empresa') {
        const candidates = [
            penseData?.task_pages,
            penseData?.taskPages,
            penseData?.parte_ii_kit_execucao?.task_pages,
            penseData?.Parte_II?.task_pages,
            penseData?.parte_i_carta_magna?.task_pages,
            this._smartFind(penseData, ['task_pages', 'landing_page', 'landingpage'])
        ];

        let raw = candidates.find(Boolean);
        if (Array.isArray(raw)) raw = raw[0];
        if (raw?.data && typeof raw.data === 'object') raw = raw.data;
        if (!raw || typeof raw !== 'object') raw = {};

        // 🎯 Derivar conteúdo da Carta Magna do PENSE — não usar boilerplate Taskdun
        const cartaMagna = penseData?.parte_i_carta_magna || penseData?.Parte_I || {};
        const analise = cartaMagna?.analise_mercado || cartaMagna?.analiseMercado || {};
        const extractText = (v) => {
            if (typeof v === 'string') return v.trim();
            if (v && typeof v === 'object') {
                return String(v.descricao || v.descrição || v.chamada || v.slogan || v.texto || v.text || v.body || '').trim();
            }
            return '';
        };
        const manifesto = extractText(cartaMagna?.manifesto_marca || cartaMagna?.manifesto);
        const elementoDisruptivo = extractText(cartaMagna?.elemento_disruptivo);
        const oceanoVermelho = extractText(analise?.oceano_vermelho || analise?.oceanoVermelho);
        const oceanoAzul = extractText(analise?.oceano_azul || analise?.oceanoAzul);

        // Quebrar oceanos em frases curtas para virar bullets
        const splitToBullets = (text, max = 3) => {
            if (!text) return [];
            return text
                .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/)
                .map((s) => s.trim().replace(/[.!?]+$/, ''))
                .filter((s) => s.length > 12 && s.length < 220)
                .slice(0, max);
        };

        const doresDerivadas = splitToBullets(oceanoVermelho, 3);
        const beneficiosDerivados = splitToBullets(oceanoAzul, 3);

        const heroSubheadline = manifesto
            ? (manifesto.length > 240 ? manifesto.slice(0, 237) + '…' : manifesto)
            : `Conheça a abordagem que ${companyName} usa para transformar resultados.`;

        const defaults = {
            objetivo_principal: oceanoAzul
                ? `Conectar ${companyName} aos clientes ideais através da proposta única descrita na Carta Magna.`
                : `Gerar leads qualificados para ${companyName}.`,
            persona_foco: extractText(cartaMagna?.publico_alvo || cartaMagna?.cliente_ideal) ||
                `Clientes que se identificam com a missão de ${companyName}.`,
            oferta_principal: elementoDisruptivo || `Proposta de valor única de ${companyName}.`,
            secao_hero: {
                headline: companyName,
                subheadline: heroSubheadline,
                bullets: beneficiosDerivados.length > 0 ? beneficiosDerivados : [
                    'Atendimento próximo e consultivo',
                    'Resultados mensuráveis para seu contexto',
                    'Conversa direta sem burocracia'
                ],
                cta_texto: 'Quero saber mais'
            },
            secao_problema: {
                titulo: 'O cenário que você reconhece',
                dores: doresDerivadas.length > 0 ? doresDerivadas : [
                    `Soluções genéricas que não conversam com a realidade do seu segmento`,
                    `Falta de clareza sobre o próximo passo concreto`,
                    `Resultados imprevisíveis e sem método claro`
                ]
            },
            secao_solucao: {
                titulo: `Como ${companyName} resolve isso`,
                mecanismo: elementoDisruptivo || oceanoAzul ||
                    `Abordagem própria de ${companyName} desenvolvida para entregar resultado real.`,
                beneficios: beneficiosDerivados.length > 0 ? beneficiosDerivados : [
                    'Atendimento personalizado para seu caso',
                    'Método que respeita a realidade do seu negócio',
                    'Acompanhamento próximo desde o primeiro contato'
                ]
            },
            secao_prova: {
                titulo: 'Por que confiar',
                provas: [
                    `Experiência consolidada no segmento de ${companyName}`,
                    `Abordagem própria, não copiada de fórmulas genéricas`,
                    `Foco em resultado prático, não em discurso`
                ]
            },
            secao_oferta: {
                titulo: 'Como começar',
                entregaveis: [
                    'Conversa inicial sem compromisso',
                    'Diagnóstico do seu caso específico',
                    'Plano de próximos passos claro'
                ],
                garantia: 'Sem pressão. Se não fizer sentido, não avança.'
            },
            secao_faq: [
                {
                    pergunta: `Como funciona o primeiro contato com ${companyName}?`,
                    resposta: 'Você inicia uma conversa pelo chat aqui na página e a gente conduz a partir do seu contexto.'
                },
                {
                    pergunta: 'Preciso saber alguma coisa antes de começar?',
                    resposta: 'Não. Basta vir com sua dúvida ou necessidade — a gente cuida do resto.'
                }
            ],
            ctas_secundarios: ['Falar agora', 'Tirar dúvidas'],
            chatbot_conversao: {
                gatilho_abertura: 'Após leitura da proposta principal.',
                mensagem_convite: 'Quer trocar uma ideia rápida sobre seu caso?',
                objetivo_conversa: 'Entender o contexto e direcionar para a melhor solução.'
            }
        };

        const merged = this._deepMergeObjects(defaults, raw);
        merged.secao_hero = this._deepMergeObjects(defaults.secao_hero, merged.secao_hero);
        merged.secao_problema = this._deepMergeObjects(defaults.secao_problema, merged.secao_problema);
        merged.secao_solucao = this._deepMergeObjects(defaults.secao_solucao, merged.secao_solucao);
        merged.secao_prova = this._deepMergeObjects(defaults.secao_prova, merged.secao_prova);
        merged.secao_oferta = this._deepMergeObjects(defaults.secao_oferta, merged.secao_oferta);
        merged.chatbot_conversao = this._deepMergeObjects(defaults.chatbot_conversao, merged.chatbot_conversao);

        const heroBullets = this._normalizeStringList(merged?.secao_hero?.bullets);
        merged.secao_hero.bullets = heroBullets.length > 0 ? heroBullets : defaults.secao_hero.bullets;

        const dores = this._normalizeStringList(merged?.secao_problema?.dores);
        merged.secao_problema.dores = dores.length > 0 ? dores : defaults.secao_problema.dores;

        const beneficios = this._normalizeStringList(merged?.secao_solucao?.beneficios);
        merged.secao_solucao.beneficios = beneficios.length > 0 ? beneficios : defaults.secao_solucao.beneficios;

        const provas = this._normalizeStringList(merged?.secao_prova?.provas);
        merged.secao_prova.provas = provas.length > 0 ? provas : defaults.secao_prova.provas;

        const entregaveis = this._normalizeStringList(merged?.secao_oferta?.entregaveis);
        merged.secao_oferta.entregaveis = entregaveis.length > 0 ? entregaveis : defaults.secao_oferta.entregaveis;

        const ctasSecundarios = this._normalizeStringList(merged?.ctas_secundarios);
        merged.ctas_secundarios = ctasSecundarios.length > 0 ? ctasSecundarios : defaults.ctas_secundarios;

        if (Array.isArray(merged?.secao_faq)) {
            merged.secao_faq = merged.secao_faq
                .map((item) => ({
                    pergunta: this._pickFirstNonEmptyString(item?.pergunta, item?.question),
                    resposta: this._pickFirstNonEmptyString(item?.resposta, item?.answer)
                }))
                .filter((item) => item.pergunta && item.resposta);
        } else {
            merged.secao_faq = [];
        }

        if (merged.secao_faq.length === 0) {
            merged.secao_faq = defaults.secao_faq;
        }

        return merged;
    }

    _extractTaskPagesDesignSystem(tvidData = {}, tvidFormatted = {}) {
        const candidates = [
            tvidData?.parte_v_task_pages_design_system,
            tvidData?.parte_V_task_pages_design_system,
            tvidData?.task_pages_design_system,
            this._smartFind(tvidData, ['task_pages_design_system', 'parte_v_task_pages_design_system'])
        ];

        let raw = candidates.find(Boolean);
        if (Array.isArray(raw)) raw = raw[0];
        if (raw?.data && typeof raw.data === 'object') raw = raw.data;
        if (!raw || typeof raw !== 'object') raw = {};

        const palette = tvidFormatted?.parte_ii_pilares_identidade?.paleta_cores || {};
        const typography = tvidFormatted?.parte_ii_pilares_identidade?.tipografia || {};
        const baseFont = this._pickFirstNonEmptyString(
            typography?.fonte_principal?.familia,
            typography?.familia,
            'Montserrat'
        );

        const pickHex = (...values) => {
            for (const value of values) {
                const str = String(value || '').trim();
                if (/^#[0-9A-Fa-f]{6}$/.test(str)) return str;
            }
            return '';
        };

        const defaults = {
            tema_geral: 'Landing premium orientada a conversão, com hierarquia clara e foco em clareza de oferta.',
            tokens_interface: {
                cores: {
                    fundo: pickHex(palette?.base?.hex, '#0B1220') || '#0B1220',
                    texto: pickHex(palette?.informacao?.hex, '#E5E7EB') || '#E5E7EB',
                    destaque: pickHex(palette?.hierarquia?.hex, '#38BDF8') || '#38BDF8',
                    acao: pickHex(palette?.acao?.hex, '#22D3EE') || '#22D3EE',
                    superficie: '#111B2F'
                },
                tipografia: {
                    titulo: baseFont,
                    corpo: baseFont
                },
                espacamento: {
                    base: 8,
                    secao: 80
                },
                raio: {
                    card: '18px',
                    botao: '12px'
                },
                sombra: {
                    card: '0 24px 48px rgba(0,0,0,0.35)'
                }
            },
            layout_landing: {
                ordem_recomendada_secoes: ['hero', 'problema', 'solucao', 'prova', 'oferta', 'faq', 'chatbot'],
                estilo_de_fundos_por_secao: {
                    hero: 'gradiente escuro com destaque no bloco de oferta',
                    blocos: 'superfície escura com borda suave'
                },
                uso_de_imagens: 'Usar imagem principal no hero e evitar poluição visual nas seções de texto.'
            },
            componentes_conversao: {
                botao_cta: 'Botão primário de alto contraste e texto objetivo.',
                bloco_prova: 'Cards de prova social e sinais de autoridade.',
                bloco_oferta: 'Lista clara de entregáveis com CTA de decisão.',
                area_ativacao_chatbot: 'Convite explícito para iniciar conversa no chatbot.'
            },
            diretrizes_responsivas: 'Mobile-first, tipografia legível e CTAs com largura total em telas pequenas.'
        };

        const merged = this._deepMergeObjects(defaults, raw);
        merged.tokens_interface = this._deepMergeObjects(defaults.tokens_interface, merged.tokens_interface);
        merged.layout_landing = this._deepMergeObjects(defaults.layout_landing, merged.layout_landing);
        merged.componentes_conversao = this._deepMergeObjects(defaults.componentes_conversao, merged.componentes_conversao);
        return merged;
    }

    _buildTaskPagesHtml({
        companyName,
        copy,
        design,
        heroImageUrl,
        galleryImageUrls = [],
        chatbotUrl,
        chatbotName,
        companyLogoUrl,
        taskbotMode = 'inline'
    }) {
        const colors = design?.tokens_interface?.cores || {};
        const typo = design?.tokens_interface?.tipografia || {};
        const spacing = design?.tokens_interface?.espacamento || {};
        const radius = design?.tokens_interface?.raio || {};
        const shadow = design?.tokens_interface?.sombra || {};

        const sectionGap = Number.isFinite(Number(spacing?.secao)) ? Number(spacing.secao) : 72;
        const surfaceColor = this._pickFirstNonEmptyString(colors?.superficie, '#111B2F');
        const backgroundColor = this._pickFirstNonEmptyString(colors?.fundo, '#0B1220');
        const textColor = this._pickFirstNonEmptyString(colors?.texto, '#E5E7EB');
        const accentColor = this._pickFirstNonEmptyString(colors?.destaque, '#38BDF8');
        const actionColor = this._pickFirstNonEmptyString(colors?.acao, '#22D3EE');
        const cardRadius = this._pickFirstNonEmptyString(radius?.card, '18px');
        const buttonRadius = this._pickFirstNonEmptyString(radius?.botao, '12px');
        const cardShadow = this._pickFirstNonEmptyString(shadow?.card, '0 24px 48px rgba(0,0,0,0.35)');

        const titleFont = this._pickFirstNonEmptyString(typo?.titulo, 'Montserrat');
        const bodyFont = this._pickFirstNonEmptyString(typo?.corpo, titleFont);

        const heroBullets = this._normalizeStringList(copy?.secao_hero?.bullets);
        const problemaItems = this._normalizeStringList(copy?.secao_problema?.dores);
        const solucaoItems = this._normalizeStringList(copy?.secao_solucao?.beneficios);
        const provaItems = this._normalizeStringList(copy?.secao_prova?.provas);
        const ofertaItems = this._normalizeStringList(copy?.secao_oferta?.entregaveis);
        const faqItems = Array.isArray(copy?.secao_faq) ? copy.secao_faq : [];
        const ctasSecundarios = this._normalizeStringList(copy?.ctas_secundarios);
        const companyInitials = String(companyName || 'TP')
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((chunk) => chunk.charAt(0).toUpperCase())
            .join('') || 'TP';
        const logoUrl = this._toTaskPageAssetUrl(companyLogoUrl || '');
        const resolvedTaskbotMode = this._normalizeTaskbotMode(taskbotMode);
        const wantsBubbleChatbot = resolvedTaskbotMode === 'bubble' || resolvedTaskbotMode === 'both';
        const bubbleInstall = wantsBubbleChatbot
            ? this._extractTypebotInstallFromViewerUrl(chatbotUrl || '')
            : null;
        const includeBubbleChatbot = Boolean(bubbleInstall?.publicId && bubbleInstall?.apiHost);
        const includeInlineChatbot = Boolean(chatbotUrl) && (
            resolvedTaskbotMode === 'inline' ||
            resolvedTaskbotMode === 'both' ||
            (resolvedTaskbotMode === 'bubble' && !includeBubbleChatbot)
        );

        const renderList = (items) =>
            items
                .map((item) => `<li><span class="dot"></span><span>${this._escapeHtml(item)}</span></li>`)
                .join('\n');

        const renderFaq = faqItems
            .map((item) => `
                <details class="faq-item">
                    <summary>${this._escapeHtml(item?.pergunta || '')}</summary>
                    <p>${this._escapeHtml(item?.resposta || '')}</p>
                </details>
            `)
            .join('\n');

        const secondaryCtasHtml = ctasSecundarios.length > 0
            ? ctasSecundarios
                .map((cta) => `<a href="#lead-conversao" class="btn btn-secondary">${this._escapeHtml(cta)}</a>`)
                .join('\n')
            : '';
        const taskbotActionLabel = this._buildTaskbotActionLabel(chatbotName);

        const topbarTaskbotAction = chatbotUrl
            ? `<a class="btn btn-secondary topbar-taskbot" href="${this._escapeHtml(chatbotUrl)}" target="_blank" rel="noopener">${this._escapeHtml(taskbotActionLabel)}</a>`
            : '';

        const chatbotSection = chatbotUrl
            ? `
                <section class="section panel" id="lead-conversao">
                    <h2>Converse com nosso assistente agora</h2>
                    <p>${this._escapeHtml(copy?.chatbot_conversao?.mensagem_convite || 'Responda algumas perguntas e receba direcionamento imediato.')}</p>
                    <div class="chatbot-actions">
                        <a class="btn btn-primary" href="${this._escapeHtml(chatbotUrl)}" target="_blank" rel="noopener">Abrir Chatbot</a>
                    </div>
                    ${includeInlineChatbot ? `
                    <div class="chatbot-frame">
                        <iframe src="${this._escapeHtml(chatbotUrl)}" title="Taskbot" loading="lazy"></iframe>
                    </div>
                    ` : ''}
                    ${includeBubbleChatbot && !includeInlineChatbot ? `
                    <div class="chatbot-mode-note">
                        O chatbot está em modo bubble (canto inferior direito da página).
                    </div>
                    ` : ''}
                </section>
            `
            : `
                <section class="section panel" id="lead-conversao">
                    <h2>Converse com nosso assistente agora</h2>
                    <p>${this._escapeHtml(copy?.chatbot_conversao?.mensagem_convite || 'Fale com nosso time para receber uma avaliação inicial.')}</p>
                    <div class="chatbot-actions">
                        <a class="btn btn-primary" href="#hero">${this._escapeHtml(copy?.secao_hero?.cta_texto || 'Quero iniciar agora')}</a>
                    </div>
                </section>
            `;

        const bubbleScriptBlock = includeBubbleChatbot
            ? `
  <script type="module">
    import Typebot from "https://cdn.jsdelivr.net/npm/@typebot.io/js@0/dist/web.js";
    Typebot.initBubble({
      typebot: ${JSON.stringify(String(bubbleInstall.publicId || ''))},
      apiHost: ${JSON.stringify(String(bubbleInstall.apiHost || ''))}
    });
  </script>
`
            : '';

        const heroImageBlock = heroImageUrl
            ? `<img class="hero-image" src="${this._escapeHtml(heroImageUrl)}" alt="Imagem principal da campanha" />`
            : `<div class="hero-image fallback">Visual principal<br/>em preparação</div>`;

        const normalizedGallery = Array.isArray(galleryImageUrls)
            ? galleryImageUrls.filter((url) => typeof url === 'string' && String(url).trim()).slice(0, 2)
            : [];

        const proofImageUrl = normalizedGallery[0] || '';
        const offerImageUrl = normalizedGallery[1] || '';
        const proofImageBlock = proofImageUrl
            ? `<img class="section-image" src="${this._escapeHtml(proofImageUrl)}" alt="Imagem de apoio da seção de provas" loading="lazy" />`
            : '';
        const offerImageBlock = offerImageUrl
            ? `<img class="section-image" src="${this._escapeHtml(offerImageUrl)}" alt="Imagem de apoio da seção de oferta" loading="lazy" />`
            : '';

        const companyLogoBlock = logoUrl
            ? `<img class="company-logo-img" src="${this._escapeHtml(logoUrl)}" alt="Logo ${this._escapeHtml(companyName)}" loading="lazy" />`
            : `<span class="company-logo-fallback">${this._escapeHtml(companyInitials)}</span>`;

        return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${this._escapeHtml(companyName)} | Task Page</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: ${backgroundColor};
      --surface: ${surfaceColor};
      --text: ${textColor};
      --accent: ${accentColor};
      --action: ${actionColor};
      --radius-card: ${cardRadius};
      --radius-btn: ${buttonRadius};
      --card-shadow: ${cardShadow};
      --section-gap: ${sectionGap}px;
      --font-title: '${this._escapeHtml(titleFont)}', Montserrat, sans-serif;
      --font-body: '${this._escapeHtml(bodyFont)}', Montserrat, sans-serif;
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: var(--font-body);
      color: var(--text);
      background:
        radial-gradient(1200px 400px at 10% -10%, rgba(56,189,248,0.24), transparent 60%),
        radial-gradient(900px 320px at 90% -5%, rgba(34,211,238,0.20), transparent 55%),
        var(--bg);
      line-height: 1.6;
    }

    .container {
      width: min(1120px, 92%);
      margin: 0 auto;
      padding: 36px 0 70px;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      letter-spacing: .08em;
      text-transform: uppercase;
      color: var(--accent);
      font-family: var(--font-title);
      margin-bottom: 18px;
      font-size: .85rem;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
    }

    .topbar-taskbot {
      padding: 10px 14px;
      font-size: .82rem;
    }

    .company-logo {
      width: clamp(156px, 26vw, 280px);
      min-width: 156px;
      height: 74px;
      border-radius: 12px;
      border: 1px solid rgba(148,163,184,0.32);
      background: rgba(5,11,22,0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,0.25);
      padding: 8px 14px;
      flex: 0 0 auto;
    }

    .company-logo-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: center;
      background: transparent;
      padding: 0;
    }

    .company-logo-fallback {
      font-family: var(--font-title);
      font-weight: 800;
      letter-spacing: .04em;
      color: #dbe5f5;
      font-size: .95rem;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
    }

    .hero {
      display: grid;
      grid-template-columns: 1.1fr .9fr;
      gap: 28px;
      align-items: center;
      padding: 30px;
      background: rgba(17,27,47,0.8);
      border: 1px solid rgba(148,163,184,0.22);
      border-radius: var(--radius-card);
      box-shadow: var(--card-shadow);
      backdrop-filter: blur(6px);
    }

    h1, h2, h3 {
      margin: 0 0 12px;
      font-family: var(--font-title);
      line-height: 1.15;
      letter-spacing: -0.01em;
    }

    h1 {
      font-size: clamp(1.8rem, 4.3vw, 3rem);
      color: #fff;
    }

    h2 {
      font-size: clamp(1.3rem, 2.9vw, 2rem);
      color: #fff;
    }

    .subtitle { opacity: .9; margin: 0 0 20px; }

    .hero-list, .list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 10px;
    }

    .hero-list li, .list li {
      display: flex;
      gap: 9px;
      align-items: flex-start;
    }

    .dot {
      width: 10px;
      height: 10px;
      border-radius: 99px;
      margin-top: 9px;
      flex: 0 0 auto;
      background: linear-gradient(135deg, var(--accent), var(--action));
    }

    .cta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 22px;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border-radius: var(--radius-btn);
      padding: 12px 16px;
      text-decoration: none;
      font-weight: 700;
      font-size: .95rem;
      border: 1px solid transparent;
      transition: transform .16s ease, opacity .16s ease;
    }

    .btn:hover { transform: translateY(-1px); }

    .btn-primary {
      color: #041018;
      background: linear-gradient(135deg, var(--accent), var(--action));
    }

    .btn-secondary {
      color: var(--text);
      border-color: rgba(148,163,184,0.35);
      background: rgba(15,23,42,0.45);
    }

    .hero-image {
      width: 100%;
      border-radius: calc(var(--radius-card) - 4px);
      border: 1px solid rgba(148,163,184,0.3);
      min-height: 320px;
      object-fit: cover;
      background: #0f172a;
    }

    .hero-image.fallback {
      display: grid;
      place-items: center;
      font-family: var(--font-title);
      font-weight: 800;
      letter-spacing: .06em;
      color: #e2e8f0;
      text-align: center;
      line-height: 1.4;
      background:
        radial-gradient(circle at 20% 20%, rgba(34,211,238,0.18), transparent 60%),
        #0f172a;
    }

    .section-image {
      width: 100%;
      min-height: 220px;
      margin-top: 14px;
      border-radius: calc(var(--radius-card) - 4px);
      border: 1px solid rgba(148,163,184,0.3);
      object-fit: cover;
      background: #0f172a;
    }

    .section {
      margin-top: var(--section-gap);
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }

    .panel {
      background: rgba(17,27,47,0.7);
      border: 1px solid rgba(148,163,184,0.18);
      border-radius: var(--radius-card);
      box-shadow: var(--card-shadow);
      padding: 24px;
    }

    .faq-item {
      border-top: 1px solid rgba(148,163,184,0.25);
      padding: 12px 0;
    }

    .faq-item:first-child { border-top: 0; padding-top: 0; }
    .faq-item summary {
      cursor: pointer;
      font-weight: 700;
      color: #fff;
      list-style: none;
    }
    .faq-item p { margin: 10px 0 0; opacity: .9; }

    .chatbot-actions { margin-top: 16px; }
    .chatbot-mode-note {
      margin-top: 14px;
      border: 1px dashed rgba(148,163,184,0.35);
      border-radius: 12px;
      padding: 12px 14px;
      color: #cbd5e1;
      font-size: .9rem;
      background: rgba(15,23,42,0.45);
    }
    .chatbot-frame {
      margin-top: 16px;
      border-radius: calc(var(--radius-card) - 6px);
      overflow: hidden;
      border: 1px solid rgba(148,163,184,0.24);
      background: #050b16;
      min-height: 520px;
    }

    .chatbot-frame iframe {
      width: 100%;
      height: 520px;
      border: 0;
      background: #050b16;
    }

    @media (max-width: 900px) {
      .hero { grid-template-columns: 1fr; padding: 22px; }
      .grid-2 { grid-template-columns: 1fr; }
      .container { width: min(1120px, 94%); padding-top: 24px; }
      .chatbot-frame, .chatbot-frame iframe { min-height: 460px; height: 460px; }
      .company-logo {
        width: min(74vw, 220px);
        min-width: 140px;
        height: 64px;
      }
    }
  </style>
</head>
<body>
  <main class="container">
    <div class="topbar">
      <div class="company-logo" title="Logo da empresa">${companyLogoBlock}</div>
      ${topbarTaskbotAction}
    </div>

    <section class="hero" id="hero">
      <div>
        <h1>${this._escapeHtml(copy?.secao_hero?.headline || '')}</h1>
        <p class="subtitle">${this._escapeHtml(copy?.secao_hero?.subheadline || '')}</p>
        <ul class="hero-list">
          ${renderList(heroBullets)}
        </ul>
        <div class="cta-row">
          <a class="btn btn-primary" href="#lead-conversao">${this._escapeHtml(copy?.secao_hero?.cta_texto || 'Quero iniciar agora')}</a>
          ${secondaryCtasHtml}
        </div>
      </div>
      <div>${heroImageBlock}</div>
    </section>

    <section class="section grid-2">
      <article class="panel">
        <h2>${this._escapeHtml(copy?.secao_problema?.titulo || 'Problema')}</h2>
        <ul class="list">${renderList(problemaItems)}</ul>
      </article>
      <article class="panel">
        <h2>${this._escapeHtml(copy?.secao_solucao?.titulo || 'Solução')}</h2>
        <p>${this._escapeHtml(copy?.secao_solucao?.mecanismo || '')}</p>
        <ul class="list">${renderList(solucaoItems)}</ul>
      </article>
    </section>

    <section class="section grid-2">
      <article class="panel">
        <h2>${this._escapeHtml(copy?.secao_prova?.titulo || 'Provas')}</h2>
        <ul class="list">${renderList(provaItems)}</ul>
        ${proofImageBlock}
      </article>
      <article class="panel">
        <h2>${this._escapeHtml(copy?.secao_oferta?.titulo || 'Oferta')}</h2>
        <ul class="list">${renderList(ofertaItems)}</ul>
        ${offerImageBlock}
        <p><strong>Garantia:</strong> ${this._escapeHtml(copy?.secao_oferta?.garantia || '')}</p>
      </article>
    </section>

    <section class="section panel">
      <h2>Perguntas frequentes</h2>
      ${renderFaq}
    </section>

    ${chatbotSection}
  </main>
  ${bubbleScriptBlock}
</body>
</html>`;
    }

    async _generateTaskPagesOutput({
        clientId,
        companyName,
        penseData,
        tvidData,
        tvidFormatted,
        savedImages,
        chatbotViewerUrl,
        chatbotName
    }) {
        const copy = this._extractTaskPagesCopy(penseData, companyName);
        const design = this._extractTaskPagesDesignSystem(tvidData, tvidFormatted);

        const pageImageUrls = (Array.isArray(savedImages) ? savedImages : [])
            .filter((img) => img?.status === 'saved' && String(img?.url || '').trim())
            .map((img) => this._toTaskPageAssetUrl(img.url))
            .filter(Boolean)
            .slice(0, 3);

        const heroImageUrl = pageImageUrls[0] || '';
        const galleryImageUrls = pageImageUrls.slice(1, 3);
        const companyLogoUrl = await this._resolveTaskPagesLogoUrl(clientId, penseData, tvidData);
        // Estratégia fixa do MVP: sempre entregar inline + bubble simultaneamente.
        const taskbotMode = 'both';
        const chatbotUrl = this._toAbsoluteUrl(chatbotViewerUrl || '');
        const resolvedChatbotName = this._pickFirstNonEmptyString(chatbotName, 'Taskbot');

        const html = this._buildTaskPagesHtml({
            companyName,
            copy,
            design,
            heroImageUrl,
            galleryImageUrls,
            chatbotUrl,
            chatbotName: resolvedChatbotName,
            companyLogoUrl,
            taskbotMode
        });

        const safeClientSegment = this._sanitizePathSegment(clientId, 'client');
        const pagesRoot = path.resolve(process.cwd(), 'data', 'generated-pages');
        const pagesDir = path.resolve(pagesRoot, safeClientSegment);
        const expectedPrefix = `${pagesRoot}${path.sep}`;
        if (!(pagesDir === pagesRoot || pagesDir.startsWith(expectedPrefix))) {
            throw new Error(`Invalid pages output path for clientId "${clientId}"`);
        }

        await fs.mkdir(pagesDir, { recursive: true });

        const timestamp = Date.now();
        const fileName = `landing-${timestamp}.html`;
        const filePath = path.join(pagesDir, fileName);
        await fs.writeFile(filePath, html, 'utf-8');

        const pageUrl = `/api/pages/${encodeURIComponent(safeClientSegment)}/${encodeURIComponent(fileName)}`;
        const generatedAt = new Date().toISOString();

        return {
            provider: 'task_pages',
            title: `Landing - ${companyName}`,
            landing_name: `${companyName} Task Page`,
            status: 'published',
            public_url: pageUrl,
            preview_url: pageUrl,
            publicUrl: pageUrl,
            previewUrl: pageUrl,
            editor_url: '',
            updated_at: generatedAt,
            updatedAt: generatedAt,
            local_path: filePath,
            client_segment: safeClientSegment,
            objective: copy?.objetivo_principal || '',
            company_logo_url: companyLogoUrl || '',
            chatbot_url: chatbotUrl || '',
            chatbot_name: resolvedChatbotName,
            taskbot_mode: taskbotMode,
            image_urls: pageImageUrls,
            design_system: design
        };
    }

    /**
     * Extrai array de prompts do TVID (múltiplos formatos)
     * @private
     */
    _unwrapLikelyContainers(source) {
        const queue = [source];
        const seen = new Set();
        const out = [];
        const maxNodes = 2000;

        while (queue.length > 0 && out.length < maxNodes) {
            const current = queue.shift();
            if (!current || typeof current !== 'object') continue;
            if (seen.has(current)) continue;
            seen.add(current);
            out.push(current);

            if (Array.isArray(current)) {
                for (const item of current) {
                    if (item && typeof item === 'object') queue.push(item);
                }
                continue;
            }

            for (const value of Object.values(current)) {
                if (value && typeof value === 'object') queue.push(value);
            }
        }

        return out;
    }

    /**
     * Extrai array de prompts do TVID (múltiplos formatos e níveis de aninhamento)
     * @private
     */
    _extractPromptsArray(tvidData) {
        const candidates = this._unwrapLikelyContainers(tvidData);
        const extracted = [];
        const promptFieldNames = [
            'prompt_detalhado',
            'prompt_stable_diffusion',
            'prompt',
            'prompt_text',
            'texto_prompt',
            'text'
        ];

        const pushPromptItem = (raw, fallbackCard = null) => {
            if (!raw) return;

            if (typeof raw === 'string') {
                extracted.push({
                    card: fallbackCard || `Card ${extracted.length + 1}`,
                    headline: '',
                    prompt_detalhado: raw,
                    orientacao_tecnica: ''
                });
                return;
            }

            if (typeof raw !== 'object' || Array.isArray(raw)) return;

            const promptText = promptFieldNames
                .map((field) => raw[field])
                .find((value) => typeof value === 'string' && String(value).trim().length > 0);

            if (!promptText) return;

            extracted.push({
                card:
                    raw.card_name ||
                    raw.card ||
                    raw.nome_card ||
                    raw.name ||
                    raw.type ||
                    raw.tipo ||
                    fallbackCard ||
                    `Card ${extracted.length + 1}`,
                headline: raw.headline || raw.titulo || '',
                prompt_detalhado: promptText,
                orientacao_tecnica: raw.orientacao_tecnica || raw.tecnico || ''
            });
        };

        for (const root of candidates) {
            const buckets = [
                root?.parte_iv_criativos?.prompts_ia,
                root?.parte_iv_criativos?.prompts,
                root?.parte_iii_pecas_campanha?.prompts_ia,
                root?.parte_iii_pecas_campanha?.prompts,
                root?.parte_iii_pecas_campanha?.image_prompts,
                root?.criativos?.prompts_ia,
                root?.criativos?.prompts,
                root?.prompts_ia,
                root?.prompts,
                root?.image_prompts,
                root?.cards_principais
            ];

            for (const bucket of buckets) {
                if (!bucket) continue;

                if (Array.isArray(bucket)) {
                    bucket.forEach((item, idx) => pushPromptItem(item, `Card ${idx + 1}`));
                    continue;
                }

                if (typeof bucket === 'object') {
                    Object.entries(bucket).forEach(([key, item]) => pushPromptItem(item, key));
                }
            }
        }

        // Fallback robusto: varre toda a árvore e captura qualquer objeto com campos de prompt.
        const deepScan = (node, fallbackCard = null) => {
            if (!node) return;

            if (Array.isArray(node)) {
                node.forEach((item, index) => {
                    deepScan(item, fallbackCard || `Card ${index + 1}`);
                });
                return;
            }

            if (typeof node !== 'object') return;

            const hasPromptField = promptFieldNames.some((field) => {
                const value = node[field];
                return typeof value === 'string' && value.trim().length > 0;
            });

            if (hasPromptField) {
                pushPromptItem(node, fallbackCard);
            }

            for (const [key, value] of Object.entries(node)) {
                if (value && typeof value === 'object') {
                    const normalizedKey = String(key).toLowerCase();
                    let nextFallback = fallbackCard;
                    if (normalizedKey.includes('avatar')) {
                        nextFallback = 'avatar_chatbot';
                    } else if (normalizedKey.startsWith('card')) {
                        nextFallback = String(key).replace(/_/g, ' ');
                    }
                    deepScan(value, nextFallback);
                }
            }
        };

        deepScan(tvidData);

        // Remover duplicados mantendo ordem
        const unique = [];
        const seen = new Set();
        for (const item of extracted) {
            const promptText = String(item.prompt_detalhado || '').trim();
            if (!promptText) continue;
            const dedupeKey = `${String(item.card || '').trim().toLowerCase()}::${promptText}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);
            unique.push(item);
        }

        return unique;
    }

    /**
     * Formata TVID para usuário (mantido para compatibilidade)
     * @private
     * @deprecated Use _formatTVIDPlaybook para novo formato
     */
    _formatTVIDForUser(tvid) {
        // TVID vem em tvid.TVID (estrutura do Taskelangelo)
        const tvidData = tvid.TVID || tvid;

        return {
            parte_i_fundamentos: {
                brand: tvidData.brand || {},
                conceito_visual: tvidData.conceito_visual || {}
            },
            parte_ii_sistema_visual: {
                paleta_cores: tvidData.paleta_cores || {},
                tipografia: tvidData.tipografia || {},
                componentes_ui: tvidData.componentes_ui || {}
            },
            parte_iii_pecas_campanha: {
                avatar_chatbot: tvidData.avatar_chatbot || {},
                image_prompts: tvidData.image_prompts || {}
            }
        };
    }

    /**
     * Mescla cards com imagens geradas
     * @private
     */
    _mergeCardsWithImages(pense, images) {
        const cards = pense.parte_ii_kit_execucao?.cards_redes_sociais || [];
        const cardsWithImages = [];

        cards.forEach((card, index) => {
            const image = images.find(img =>
                img.tipo === `card_criativo_${index + 1}` ||
                img.type === `card_criativo_${index + 1}`
            );

            cardsWithImages.push({
                card_numero: index + 1,
                headline: card.headline,
                legenda: card.legenda,
                card_ref: card.card,
                imagem_url: image?.url || null,
                imagem_local: image?.localPath || null,
                prompt_usado: image?.refinedPrompt || image?.prompt || null
            });
        });

        return cardsWithImages;
    }

    /**
     * Finaliza pacote completo da Simbiose
     * Consolida outputs de Dunner + Taskelangelo + gera imagens + cria chatbot
     * FORMATO PLAYBOOK: {data: {...}, metadata: {...}} para cada seção
     * @param {Object} penseResult - Output do Dunner
     * @param {Object} tvidResult - Output do Taskelangelo
     * @param {string} clientId - ID do cliente
     * @returns {Promise<Object>} Pacote completo consolidado
     */
    async finalizePackage(penseResult, tvidResult, clientId) {
        try {
            const startTime = Date.now();
            console.log('📦 NEXUS finalizando pacote completo (FORMATO PLAYBOOK)...');

            // Extrair dados dos resultados
            const pense = penseResult.pense || penseResult.data || penseResult;
            console.log('🐞 DEBUG RAW PENSE:', JSON.stringify(pense, null, 2));
            const tvid = tvidResult.tvid || tvidResult.data || tvidResult;
            console.log('🐞 DEBUG RAW TVID:', JSON.stringify(tvid, null, 2));

            // 1. Extrair prompts de imagem do TVID
            console.log('   📝 DEBUG: Estrutura tvidResult:', JSON.stringify(Object.keys(tvidResult), null, 2));
            let imagePrompts = this._extractImagePrompts(tvidResult);
            if (imagePrompts.length === 0) {
                console.warn('   ⚠️ Nenhum prompt encontrado no TVID. Gerando fallback a partir do P.E.N.S.E...');
                imagePrompts = this._buildFallbackImagePromptsFromPense(pense, tvid);
            }
            console.log(`   ${imagePrompts.length} prompts de imagem identificados`);

            // 2. Gerar imagens (provider selecionável via .env)
            const imagesProvider = getImagesProvider();
            console.log(`   🎨 Provider de imagens: ${imagesProvider}`);
            let generatedImages = [];

            // Preparar prompts base (reutilizamos para providers)
            const preparedPrompts = imagePrompts.map((prompt, index) => {
                const basePrompt = prompt.prompt || prompt.prompt_detalhado || '';

                // Limpeza comum (remove “negative prompt” legado)
                let cleaned = String(basePrompt || '')
                    .replace(/negative prompt\s*:\s*[^\\n]+/gi, '')
                    .replace(/support message context\s*:\s*["“][\s\S]*?["”]\.?/gi, '')
                    .replace(/body copy context\s*:\s*["“][\s\S]*?["”]\.?/gi, '')
                    .replace(/copy context\s*:\s*["“][\s\S]*?["”]\.?/gi, '')
                    .replace(/\b(copy|body copy|caption|paragraph|cta)\s*(context)?\s*[:\-–]\s*[^.,;\n]+/gi, '')
                    .replace(/\b(include|integrate|add|write)\s+(the\s+)?(full\s+)?(copy|caption|paragraph|cta|body text)\b[^.]*\.?/gi, '')
                    .replace(/\b(headline|title|caption|subtitle|slogan|tagline)\s*[:\-–]\s*[^.,;\n]+/gi, '')
                    .replace(/\bno text\b/gi, '')
                    .replace(/\bno words\b/gi, '')
                    .replace(/\bno letters\b/gi, '')
                    .replace(/\bno typography\b/gi, '')
                    .replace(/\s{2,}/g, ' ')
                    .trim();

                // Para Kontext, removemos qualquer instrução de texto/tipografia (já que não queremos texto no render).
                if (imagesProvider !== 'openai') {
                    cleaned = cleaned
                        .replace(/\b(headline|title|caption|subtitle|slogan|tagline|copywriting|callout|banner|typography|text overlay|overlay text|text)\b/gi, '')
                        .replace(/\s{2,}/g, ' ')
                        .trim();
                }

                return {
                    name: prompt.type || prompt.tipo || `card-${index + 1}`,
                    prompt: cleaned || '',
                    metadata: {
                        card: prompt.card || prompt.type,
                        headline: prompt.headline
                    }
                };
            });

            if (imagesProvider === 'off' || preparedPrompts.length === 0) {
                console.log('   ⏭️ Geração de imagens desabilitada (TASKDUN_IMAGES_PROVIDER=off) ou sem prompts.');
                generatedImages = [];
            } else if (imagesProvider === 'openai') {
                console.log('   🎨 Gerando imagens via OpenAI (GPT Image)...');
                generatedImages = await generateImagesOpenAI(preparedPrompts);
                console.log(`   ✅ ${generatedImages.filter(i => i.success).length}/${generatedImages.length} imagens geradas (OpenAI)`);
            } else {
                console.log('   🎨 Gerando imagens via Kontext Flux 2 Pro...');
                try {
                    const { generateMultipleImages: generateImagesKontextFlux } = await import('./kontext-flux.service.js');
                    const noTextSuffix = 'no text, no words, no letters, no typography, no watermark, no logo, no subtitles, no signage, no labels, no captions, no titles, no UI, no interface, no printed materials, not a poster, not a flyer, not a brochure, not a presentation slide, not a magazine cover, not a website screenshot';
                    const kontextPrompts = preparedPrompts.map(p => ({
                        ...p,
                        prompt: p.prompt ? `${p.prompt}, ${noTextSuffix}` : noTextSuffix
                    }));

                    // Chamar Kontext Flux 2 Pro
                    generatedImages = await generateImagesKontextFlux(kontextPrompts, 1);
                    console.log(`   ✅ ${generatedImages.filter(i => i.success).length}/${generatedImages.length} imagens geradas com sucesso`);

                    // RETRY INTELIGENTE: Reescrever prompts que falharam por content policy
                    const failedImages = generatedImages.filter(img =>
                        !img.success && (
                            img.error?.includes('violence') ||
                            img.error?.includes('content') ||
                            img.error?.includes('400')
                        )
                    );

                    if (failedImages.length > 0) {
                        console.log(`\n   🔄 NEXUS RETRY: ${failedImages.length} imagens precisam de reescrita...`);

                        for (const failed of failedImages) {
                            const originalIndex = generatedImages.findIndex(img => img.name === failed.name);
                            const originalPrompt = kontextPrompts.find(p => p.name === failed.name);

                            if (originalPrompt) {
                                const rewrittenPrompt = await this._rewriteRejectedPrompt(
                                    originalPrompt.prompt,
                                    failed.error
                                );

                                console.log(`   🔁 Tentando novamente: ${failed.name}...`);
                                const retryResult = await generateImagesKontextFlux([{
                                    ...originalPrompt,
                                    prompt: rewrittenPrompt
                                }], 1);

                                if (retryResult[0]?.success) {
                                    generatedImages[originalIndex] = {
                                        ...retryResult[0],
                                        rewrittenPrompt: rewrittenPrompt,
                                        wasRetried: true
                                    };
                                    console.log(`   ✅ RETRY SUCESSO: ${failed.name}`);
                                } else {
                                    console.log(`   ❌ RETRY FALHOU: ${failed.name}`);
                                }
                            }
                        }

                        console.log(`   📊 Após retry: ${generatedImages.filter(i => i.success).length}/${generatedImages.length} imagens OK`);
                    }
                } catch (imgError) {
                    console.error('   ⚠️ Erro na geração de imagens:', imgError.message);
                    generatedImages = imagePrompts.map(p => ({
                        success: false,
                        name: p.type || p.tipo,
                        error: imgError.message,
                        fallback: true
                    }));
                }
            }

            // 3. Gerar chatbot playbook (Typebot copy)
            console.log('   🤖 Gerando chatbot playbook...');
            const chatbotStartTime = Date.now();

            // Garantir que _generateChatbotPlaybook seja chamado corretamente
            let rawChatbotConfig = {};
            try {
                rawChatbotConfig = await this._generateChatbotPlaybook(pense, tvid);
            } catch (chatError) {
                console.error('   ❌ Erro ao gerar copy do chatbot:', chatError);
                // Fallback básico se a IA falhar
                rawChatbotConfig = {
                    chatbot: {
                        nome_bot: "Assistente Virtual",
                        fluxo_perguntas: {
                            "1_nome_intro": "Olá! Qual seu nome?",
                            "2_situacao_pergunta": "Como podemos ajudar hoje?",
                            "3_whatsapp_pergunta": "Qual seu WhatsApp?",
                            "4_problema_pergunta": "Qual maior desafio?",
                            "5_implicacao_pergunta": "O que acontece se não resolver?",
                            "6_necessidade_pergunta": "Quer resolver agora?",
                            "7_encerramento": { "opcao_1_agendar": "Agendado!" }
                        }
                    }
                };
            }

            const chatbotConfig = await this._normalizeChatbotConfig(rawChatbotConfig, clientId, pense);
            const chatbotTime = ((Date.now() - chatbotStartTime) / 1000).toFixed(2);
            let typebotProvisioning = null;

            // 4. Métricas consolidadas
            const tempoTotal = ((Date.now() - startTime) / 1000).toFixed(2);
            const tempoDunner = ((penseResult.metadata?.tempo_execucao_ms || 0) / 1000).toFixed(2);
            const tempoTaskelangelo = ((tvidResult.metadata?.tempo_execucao_ms || 0) / 1000).toFixed(2);
            const custoEstimado = (
                (penseResult.metadata?.custo_estimado || 0) +
                (tvidResult.metadata?.custo_estimado || 0) +
                0.005 // Custo chatbot (estimado)
            );

            // 5. Montar Pacote Final (Golden Standard - Flat Structure)
            // O formato deve ser idêntico ao 'alcateia-advocacia...json'

            // Preparar dados TVID com URLs de imagem injetadas
            const tvidFormatted = this._formatTVIDPlaybook(tvid);

            // INJEÇÃO DE IMAGENS - Salvar base64 como PNG e gerar URLs
            const savedImages = [];
            if (generatedImages && generatedImages.length > 0) {
                console.log('   💾 Salvando imagens geradas...');

                for (let i = 0; i < generatedImages.length; i++) {
                    const img = generatedImages[i];
                    if (img && img.success && img.imageBase64) {
                        try {
                            // Criar diretório para imagens do cliente
                            const imagesDir = path.join(process.cwd(), 'data', 'generated-images', clientId);
                            await fs.mkdir(imagesDir, { recursive: true });

                            // Preparar buffer da imagem
                            let imageBuffer = Buffer.from(img.imageBase64, 'base64');

                            // Headline: com GPT Image, o texto já vem nativo na imagem (sem sharp).
                            const headline = img.metadata?.headline;

                            // Salvar imagem (com ou sem headline)
                            const fileName = `card-${i + 1}-${Date.now()}.png`;
                            const filePath = path.join(imagesDir, fileName);
                            await fs.writeFile(filePath, imageBuffer);

                            // Gerar URL relativa (para servir via express.static ou similar)
                            const imageUrl = `/api/images/${clientId}/${fileName}`;

                            savedImages.push({
                                card: img.name || `card-${i + 1}`,
                                url: imageUrl,
                                localPath: filePath,
                                headline: headline || null,
                                status: 'saved'
                            });

                            console.log(`   ✅ Imagem ${i + 1} salva: ${fileName}`);
                        } catch (saveError) {
                            console.error(`   ⚠️ Erro ao salvar imagem ${i + 1}:`, saveError.message);
                            savedImages.push({
                                card: img.name || `card-${i + 1}`,
                                error: saveError.message,
                                status: 'failed'
                            });
                        }
                    } else if (img && !img.success) {
                        savedImages.push({
                            card: img.name || `card-${i + 1}`,
                            error: img.error || 'Geração falhou',
                            status: 'failed'
                        });
                    }
                }

                console.log(`   📊 ${savedImages.filter(i => i.status === 'saved').length}/${savedImages.length} imagens salvas`);
            }

            // Injetar URLs no TVID formatado
            if (savedImages.length > 0 && tvidFormatted.parte_iv_criativos?.prompts_ia) {
                tvidFormatted.parte_iv_criativos.prompts_ia.forEach((prompt, index) => {
                    const savedImg = savedImages[index];
                    if (savedImg && savedImg.status === 'saved') {
                        prompt.imagem_url = savedImg.url;
                        prompt.imagem_local_path = savedImg.localPath;
                        prompt.status = 'generated';
                    } else if (savedImg) {
                        prompt.error = savedImg.error;
                        prompt.status = 'failed';
                    }
                });
            }

            const imagesForArtifacts = savedImages.map((img, idx) => {
                const originalPrompt = imagePrompts?.[idx];
                return {
                    localPath: img.localPath,
                    url: img.url,
                    prompt: originalPrompt?.prompt || originalPrompt?.prompt_detalhado,
                    refinedPrompt: null,
                    type: img.card,
                    name: img.card,
                    headline: img.headline
                };
            });

            // 3.1 Provisionar Typebot após salvar imagens (permite avatar dinâmico por cliente)
            if (chatbotConfig && chatbotConfig.provider === 'typebot') {
                const resolvedAvatarUrl = this._resolveTypebotAvatarUrl(tvid, savedImages);
                const avatarOverrides = {
                    settings: {
                        avatar: {
                            enabled: true,
                            isEnabled: true,
                            url: resolvedAvatarUrl,
                            name: chatbotConfig?.bot_name || 'Assistente'
                        }
                    }
                };

                chatbotConfig.typebot_overrides = this._deepMergeObjects(
                    chatbotConfig.typebot_overrides,
                    avatarOverrides
                );

                console.log(`🖼️ [Typebot] Avatar selecionado: ${resolvedAvatarUrl}`);

                try {
                    console.log('\n🧩 [Typebot] Iniciando provisionamento do Taskbot...');
                    typebotProvisioning = await this._provisionTypebot(chatbotConfig, clientId);
                    console.log(`🧩 [Typebot] Resultado: status=${typebotProvisioning?.status}, publicId=${typebotProvisioning?.publicId || 'N/A'}`);
                } catch (e) {
                    const errorMsg = e?.message || String(e);
                    console.error('❌ [Typebot] FALHA CRÍTICA ao provisionar Typebot:');
                    console.error(`   Erro: ${errorMsg}`);
                    console.error(`   Stack: ${e?.stack || 'N/A'}`);
                    typebotProvisioning = { status: 'error', error: errorMsg, diagnostic: 'exception_in_provisioning' };
                }
            } else {
                console.log(`ℹ️ [Typebot] Provisionamento pulado (provider: ${chatbotConfig?.provider || 'undefined'})`);
            }

            // 3.2 Gerar Task Page (LP) local para preview/publicação por cliente
            let taskPagesData = null;
            try {
                const companyName =
                    this._pickFirstNonEmptyString(
                        penseResult?.cliente?.nome_empresa,
                        pense?.cliente?.nome_empresa,
                        pense?.nome_empresa
                    ) || clientId;
                // Task Pages não deve depender do provisionamento em tempo real do Typebot.
                // Se já houver URL de teste/publicação no playbook, usamos como fallback.
                const chatbotViewerUrl = this._pickFirstNonEmptyString(
                    typebotProvisioning?.viewerUrl,
                    chatbotConfig?.typebot?.viewerUrl,
                    chatbotConfig?.link_teste,
                    chatbotConfig?.test_url,
                    chatbotConfig?.viewer_url
                ) || null;

                taskPagesData = await this._generateTaskPagesOutput({
                    clientId,
                    companyName,
                    penseData: pense,
                    tvidData: tvid,
                    tvidFormatted,
                    savedImages,
                    chatbotViewerUrl,
                    chatbotName: chatbotConfig?.bot_name || chatbotConfig?.chatbot_config?.nome || ''
                });
                console.log(`🌐 [Task Pages] Landing gerada: ${taskPagesData?.public_url || 'N/A'}`);
            } catch (taskPagesError) {
                console.error(`❌ [Task Pages] Falha ao gerar landing: ${taskPagesError?.message || taskPagesError}`);
                taskPagesData = {
                    provider: 'task_pages',
                    title: `Landing - ${clientId}`,
                    landing_name: `${clientId} Task Page`,
                    status: 'error',
                    public_url: '',
                    preview_url: '',
                    publicUrl: '',
                    previewUrl: '',
                    editor_url: '',
                    updated_at: new Date().toISOString(),
                    error: String(taskPagesError?.message || taskPagesError || 'task_pages_generation_failed')
                };
            }

            const finalPackage = {
                success: true,
                cliente: {
                    nome_empresa: clientId, // Mantemos ID por segurança, mas poderia ser taskMapping.nome_empresa
                    segmento: pense.segmento || 'Não especificado'
                },
                pense: { // Wrapper 'pense' do Golden
                    data: this._formatPensePlaybook(pense),
                    metadata: {
                        timestamp: penseResult.metadata?.timestamp || new Date().toISOString(),
                        model: penseResult.metadata?.model ||
                            process.env.OPENAI_DUNNER_MODEL ||
                            NEXUS_DEPLOYMENT,
                        agent: 'DUNNER_ALFA'
                    }
                },
                tvid: { // Wrapper 'tvid' do Golden
                    data: tvidFormatted,
                    metadata: {
                        timestamp: tvidResult.metadata?.timestamp || new Date().toISOString(),
                        model: tvidResult.metadata?.model ||
                            process.env.OPENAI_TASKELANGELO_MODEL ||
                            NEXUS_DEPLOYMENT,
                        agent: 'TASKELANGELO', // Nome corrigido para match Golden
                        pense_source: {}
                    }
                },
                chatbot: { // Wrapper 'chatbot' do Golden
                    data: {
                        ...chatbotConfig,
                        typebot: typebotProvisioning
                            ? {
                                status: typebotProvisioning.status || 'unknown',
                                typebotId: typebotProvisioning.typebotId || null,
                                publicId: typebotProvisioning.publicId || null,
                                viewerUrl: typebotProvisioning.viewerUrl || null,
                                editorUrl: typebotProvisioning.editorUrl || null,
                                webhook: typebotProvisioning.webhook || null,
                                error: typebotProvisioning.error || null
                            }
                            : null
                    },
                    metadata: {
                        timestamp: new Date().toISOString(),
                        model: NEXUS_DEPLOYMENT,
                        agent: 'NEXUS',
                        pense_source: {},
                        tvid_source: null,
                        typebot: typebotProvisioning,
                        raw_response: rawChatbotConfig?.raw_response || null
                    }
                },
                task_pages: {
                    data: taskPagesData,
                    metadata: {
                        timestamp: new Date().toISOString(),
                        model: NEXUS_DEPLOYMENT,
                        agent: 'NEXUS',
                        provider: nexusLLM.provider
                    }
                },
                images: savedImages, // CRITICAL: Array de imagens para o frontend
                metricas: {
                    tempo_total: tempoTotal,
                    tempo_dunner: tempoDunner,
                    tempo_taskelangelo: tempoTaskelangelo,
                    custo_estimado: custoEstimado,
                    imagens_geradas: generatedImages.filter(img => !img.error).length,
                    custo_imagens: 0 // Simulado
                },
                timestamp: new Date().toISOString()
            };

            // Injetar URLs de imagem no TVID se necessário (opcional, o Golden separa)
            // Mas vamos manter a lista separada no user-creative-pack.json

            // Salvar artefatos do usuário (Split Logic)
            await this._generateUserArtifacts(finalPackage, imagesForArtifacts, clientId);

            // Salvar Simbiose Completa (Golden JSON)
            const packagePath = await this._saveCompletePackage(finalPackage, clientId);

            console.log(`✅ Pacote Golden Standard finalizado em ${tempoTotal}s`);
            console.log(`   Imagens: ${finalPackage.metricas.imagens_geradas}/${generatedImages.length}`);
            console.log(`   Chatbot(Typebot): ${finalPackage.chatbot?.metadata?.typebot?.publicId ? 'publicado' : 'pendente/erro'}`);
            console.log(`   Salvo em: ${packagePath}`);

            return finalPackage;

        } catch (error) {
            console.error('❌ Erro ao finalizar pacote:', error.message);
            throw error;
        }
    }

    /**
     * Valida outputs dos agentes (SEM FLUXEN)
     * @private
     */
    _validateOutputs(outputs) {
        const errors = [];

        if (!outputs) {
            errors.push('Outputs não fornecidos');
            return { valid: false, errors };
        }

        if (!outputs.dunner || !outputs.dunner.data) {
            errors.push('Output do Dunner ausente ou inválido');
        }

        if (!outputs.taskelangelo || !outputs.taskelangelo.data) {
            errors.push('Output do Taskelangelo ausente ou inválido');
        }

        // Fluxen removido - chatbot agora é gerado pelo Nexus

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Extrai prompts de imagem do TVID (agora com suporte a prompts detalhados do Taskelangelo)
     * @private
     */
    /**
     * Compila template estruturado em prompt otimizado para DALL-E 3
     * @private
     */
    /**
     * Formato validado Yellow Tail: usar prompt_detalhado DIRETO
     * DALL-E é "português de Portugal" - precisa verbosidade cinematográfica
     * @deprecated Compilador removido - Taskelangelo gera prompt pronto
     */

    _extractImagePrompts(taskelangeloOutput) {
        const prompts = [];
        try {
            console.log("   🔍 [Nexus] Iniciando extração de prompts (Smart Mode)...");
            const promptsArray = this._extractPromptsArray(taskelangeloOutput);
            console.log(`   📍 DEBUG: promptsArray length: ${promptsArray.length}`);

            if (promptsArray.length > 0) {
                console.log(`   ✅ PROMPTS DETECTADOS: ${promptsArray.length} prompts encontrados.`);

                promptsArray.forEach((item, index) => {
                    const promptKey = item.card || item.card_name || `Card ${index + 1}`;
                    const rawPrompt = item.prompt_detalhado || item.prompt || "";
                    const promptText = typeof rawPrompt === 'string' ? rawPrompt.trim() : JSON.stringify(rawPrompt);
                    if (!promptText) return;

                    const techSpecs = item.orientacao_tecnica || "High Quality";
                    const headline = item.headline || "";

                    prompts.push({
                        key: promptKey,
                        card_name: promptKey,
                        headline,
                        prompt: promptText,
                        prompt_detalhado: promptText,
                        orientacao_tecnica: techSpecs,
                        tamanho: '1024x1024',
                        quality: 'hd',
                        style: 'vivid'
                    });
                    console.log(`   📌 Extraído: [${promptKey}]`);
                });
            } else {
                console.warn("   ⚠️ ALERTA: Nenhum prompt encontrado via Smart Find.");
            }

        } catch (e) {
            console.error("   ❌ ERRO NA EXTRAÇÃO DE PROMPTS:", e.message);
        }
        return prompts;
    }

    /**
     * Fallback de prompts quando o TVID não vier com prompts_ia em formato reconhecível.
     * Usa os cards do P.E.N.S.E. para não bloquear a etapa de criativos.
     * @private
     */
    _buildFallbackImagePromptsFromPense(penseData, tvidData) {
        const prompts = [];
        try {
            const sourcePense =
                (penseData?.PENSE && typeof penseData.PENSE === 'object')
                    ? penseData.PENSE
                    : penseData;

            const cardsRaw =
                sourcePense?.Parte_II?.cards_redes_sociais ||
                sourcePense?.Parte_II?.cards ||
                sourcePense?.parte_ii_kit_execucao?.cards_redes_sociais ||
                sourcePense?.parte_ii_kit_execucao?.cards ||
                sourcePense?.parte_ii?.cards_redes_sociais ||
                sourcePense?.parte_ii?.cards ||
                sourcePense?.parte_II?.cards_redes_sociais ||
                sourcePense?.parte_II?.cards ||
                sourcePense?.cards_redes_sociais ||
                sourcePense?.cards ||
                tvidData?.parte_iv_criativos?.cards ||
                null;

            const cardsEntries = Array.isArray(cardsRaw)
                ? cardsRaw.map((card, index) => [String(index), card])
                : (cardsRaw && typeof cardsRaw === 'object')
                    ? Object.entries(cardsRaw)
                    : [];

            const normalizedCards = cardsEntries
                .filter(([, card]) => card && typeof card === 'object')
                .slice(0, 4);

            const inferCardFromKey = (key, index) => {
                const raw = String(key || '').toLowerCase();
                const match = raw.match(/card[_\-\s]?(\d+)(?:[_\-\s]?([a-z0-9_]+))?/i);
                if (!match) return `Card ${index + 1}`;
                const number = Number(match[1] || index + 1);
                const suffixRaw = String(match[2] || '').replace(/_/g, ' ').trim().toLowerCase();
                const suffixMap = {
                    dor: 'Dor',
                    ed: 'E.D.',
                    cta: 'CTA',
                    objecao: 'Objeções',
                    objecoes: 'Objeções',
                    objeção: 'Objeções',
                    objeções: 'Objeções'
                };
                const suffix = suffixMap[suffixRaw] || (suffixRaw ? suffixRaw.charAt(0).toUpperCase() + suffixRaw.slice(1) : '');
                return suffix ? `Card ${number} - ${suffix}` : `Card ${number}`;
            };

            normalizedCards.forEach(([key, card], index) => {
                const cardName =
                    String(
                        card.card ||
                        card.card_name ||
                        card.nome ||
                        card.titulo
                    ).trim();
                const inferredName = cardName || inferCardFromKey(key, index);
                const headline = String(card.headline || card.titulo || '').trim();

                const prompt = [
                    'Create a premium 1080x1080 Instagram ad image for a Brazilian marketing agency.',
                    headline ? `Use this exact Brazilian Portuguese headline as the only visible text: "${headline}".` : 'Do not render any visible text.',
                    'Do not render body copy, paragraphs, CTA blocks, logos, or watermarks.',
                    'Visual style: cinematic, modern business environment, high contrast, clean composition.',
                    'Color direction: deep navy and cyan accents, polished and professional.',
                    'No logos, no watermarks, no UI screenshots.'
                ].filter(Boolean).join(' ');

                prompts.push({
                    key: inferredName,
                    type: inferredName,
                    card: inferredName,
                    card_name: inferredName,
                    headline,
                    prompt,
                    prompt_detalhado: prompt,
                    orientacao_tecnica: '1080x1080, high-detail, social media ad'
                });
            });

            if (prompts.length > 0) {
                console.log(`   🛟 Fallback ativado: ${prompts.length} prompts gerados a partir do P.E.N.S.E.`);
            } else {
                console.warn('   ⚠️ Fallback de prompts não encontrou cards suficientes no P.E.N.S.E.');
            }
        } catch (error) {
            console.error('   ❌ Erro ao montar fallback de prompts:', error.message);
        }
        return prompts;
    }


    /**
     * Calcula métricas do pacote
     * @private
     */
    _calculateMetrics(outputs, images, startTime) {
        return {
            totalTime: Date.now() - startTime,
            outputsGenerated: 3, // Dunner, Taskelangelo, Fluxen
            imagesGenerated: images.filter(img => !img.error).length,
            imagesFailed: images.filter(img => img.error).length,
            totalTokensEstimate: this._estimateTokens(outputs),
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Estima tokens usados (aproximado)
     * @private
     */
    _estimateTokens(outputs) {
        const totalChars = JSON.stringify(outputs).length;
        return Math.ceil(totalChars / 4); // Aproximação: 4 chars = 1 token
    }

    /**
     * Salva outputs individuais em arquivos separados
     * @private
     */
    /**
     * Gera os artefatos finais para o usuário (Golden Split)
     * @private
     */
    async _generateUserArtifacts(finalPackage, images, clientId) {
        const baseDir = path.join(process.cwd(), 'resultados_simbiose', 'nexus_made');
        await fs.mkdir(path.join(baseDir, 'user_pense'), { recursive: true });
        await fs.mkdir(path.join(baseDir, 'user_tvid'), { recursive: true });
        await fs.mkdir(path.join(baseDir, 'chatbots'), { recursive: true });
        await fs.mkdir(path.join(baseDir, 'user_pages'), { recursive: true });
        await fs.mkdir(path.join(baseDir, 'cards'), { recursive: true });

        console.log(`   📂 Gerando artefatos do usuário em: ${baseDir}`);

        // 1. User P.E.N.S.E. (JSON limpo para o usuário)
        await fs.writeFile(
            path.join(baseDir, 'user_pense', `${clientId}-pense.json`),
            JSON.stringify(finalPackage.pense, null, 2)
        );

        // 2. User TVID (Brandbook limpo)
        await fs.writeFile(
            path.join(baseDir, 'user_tvid', `${clientId}-tvid.json`),
            JSON.stringify(finalPackage.tvid, null, 2)
        );

        // 3. User Chatbot (Configuração + Script)
        await fs.writeFile(
            path.join(baseDir, 'chatbots', `${clientId}-chatbot.json`),
            JSON.stringify(finalPackage.chatbot, null, 2)
        );

        // 4. User Task Pages (metadados da landing publicada)
        await fs.writeFile(
            path.join(baseDir, 'user_pages', `${clientId}-task-pages.json`),
            JSON.stringify(finalPackage.task_pages || {}, null, 2)
        );

        // 5. User Creative Pack (Imagens + Prompts)
        const creativePack = {
            images: images.map(img => ({
                localPath: img.localPath,
                url: img.url,
                prompt_full: img.prompt || img.refinedPrompt,
                type: img.type
            })),
            prompts_source: finalPackage.tvid?.data?.parte_iv_criativos?.prompts_ia || [],
            style_summary: {
                colors: finalPackage.tvid?.data?.parte_ii_pilares_identidade?.paleta_cores,
                typography: finalPackage.tvid?.data?.parte_ii_pilares_identidade?.tipografia
            }
        };

        await fs.writeFile(
            path.join(baseDir, 'cards', `${clientId}-creative-pack.json`),
            JSON.stringify(creativePack, null, 2)
        );

        console.log('   ✅ Artefatos do usuário gerados com sucesso!');
    }

    /**
     * Salva pacote completo consolidado
     * @private
     */
    async _saveCompletePackage(packageData, clientId) {
        const packageDir = path.join(process.cwd(), 'resultados_simbiose', 'output_completo');
        await fs.mkdir(packageDir, { recursive: true });

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const packagePath = path.join(packageDir, `simbiose-complete-${timestamp}.json`);

        await fs.writeFile(
            packagePath,
            JSON.stringify(packageData, null, 2)
        );

        return packagePath;
    }

    /**
     * Reseta contador diário (chamar via cron)
     */
    resetDailyCounter() {
        this.analysisCount = 0;
        console.log('🔄 Contador diário do NEXUS SO resetado');
    }

    /**
     * Retorna estatísticas do NEXUS SO
     * @returns {Object} Estatísticas
     */
    getStats() {
        return {
            analysisCount: this.analysisCount,
            dailyLimit: this.dailyLimit,
            cacheSize: this.cache.size,
            remainingAnalyses: this.dailyLimit - this.analysisCount
        };
    }
}

// Export singleton instance
const nexusSOService = new NexusSOService();
export default nexusSOService;
