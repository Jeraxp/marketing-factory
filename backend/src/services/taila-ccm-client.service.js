/**
 * TAILA CCM 1.0 CV - Client Version (app autenticado)
 *
 * Concierge de Mentes Criativas — mentora de marketing + suporte do sistema
 * para clientes logados do Taskdun Marketing PRO.
 *
 * Estratégia: OpenAI Responses API
 * Modelo padrão: gpt-5.4-mini
 *   Input  $0.75 / 1M tokens
 *   Cached $0.075 / 1M tokens
 *   Output $4.50 / 1M tokens
 *   — custo-benefício ideal para concierge de alto volume.
 *
 * Recursos:
 * - Memória persistente por userId (JSON local em data/taila-memory/)
 * - Últimas 20 trocas injetadas no contexto de cada chamada
 * - Contexto do usuário (nome, empresa, role) injetado no system prompt
 * - Base de conhecimento dos mestres embutida no prompt (ver prompt_taila_ccm_client.md)
 */

import OpenAI from 'openai';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractResponseText } from '../utils/llm-compat.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || '').trim();
const OPENAI_BASE_URL = String(process.env.OPENAI_BASE_URL || '').trim();
const OPENAI_MODEL = String(
    process.env.OPENAI_TAILA_CLIENT_MODEL ||
    'gpt-5.4-mini'
).trim();
const MAX_TOKENS = parseInt(process.env.TAILA_CLIENT_MAX_TOKENS || '1200', 10);
const MEMORY_TURNS = parseInt(process.env.TAILA_CLIENT_MEMORY_TURNS || '20', 10);

const MEMORY_DIR = path.join(process.cwd(), 'data', 'taila-memory');
if (!fs.existsSync(MEMORY_DIR)) {
    fs.mkdirSync(MEMORY_DIR, { recursive: true });
}

let _openaiClient = null;
let _systemPrompt = '';

function getOpenAIClient() {
    if (_openaiClient) return _openaiClient;
    if (!OPENAI_API_KEY) {
        throw new Error('[TAILA Client] OPENAI_API_KEY não configurada');
    }
    _openaiClient = OPENAI_BASE_URL
        ? new OpenAI({ apiKey: OPENAI_API_KEY, baseURL: OPENAI_BASE_URL })
        : new OpenAI({ apiKey: OPENAI_API_KEY });
    return _openaiClient;
}

async function loadSystemPrompt() {
    if (_systemPrompt) return _systemPrompt;

    const candidates = [
        process.env.TAILA_CLIENT_PROMPT_PATH,
        path.join(__dirname, '../../../prompts/prompt_taila_ccm_client.md'),
        path.join(process.cwd(), 'prompts', 'prompt_taila_ccm_client.md'),
    ].filter(Boolean);

    for (const p of candidates) {
        try {
            _systemPrompt = await fsPromises.readFile(p, 'utf-8');
            console.log(`✅ [TAILA Client] Prompt carregado: ${p}`);
            return _systemPrompt;
        } catch {
            // try next
        }
    }

    console.warn('⚠️ [TAILA Client] prompt_taila_ccm_client.md não encontrado, usando fallback');
    _systemPrompt = 'Você é Taila, Mentora e CS Suportiva da Taskdun. Responda sempre em português do Brasil com empatia e profundidade técnica.';
    return _systemPrompt;
}

function memoryFilePath(userId) {
    const safeId = String(userId || 'anon').replace(/[^a-zA-Z0-9_\-]/g, '_');
    return path.join(MEMORY_DIR, `${safeId}.json`);
}

async function loadUserMemory(userId) {
    if (!userId) return { turns: [], profile: {} };
    try {
        const raw = await fsPromises.readFile(memoryFilePath(userId), 'utf-8');
        const parsed = JSON.parse(raw);
        return {
            turns: Array.isArray(parsed?.turns) ? parsed.turns : [],
            profile: parsed?.profile && typeof parsed.profile === 'object' ? parsed.profile : {},
        };
    } catch {
        return { turns: [], profile: {} };
    }
}

async function saveUserMemory(userId, memory) {
    if (!userId) return;
    try {
        const trimmed = {
            updatedAt: new Date().toISOString(),
            profile: memory.profile || {},
            turns: (memory.turns || []).slice(-MEMORY_TURNS * 2), // pares user+assistant
        };
        await fsPromises.writeFile(memoryFilePath(userId), JSON.stringify(trimmed, null, 2), 'utf-8');
    } catch (err) {
        console.warn(`⚠️ [TAILA Client] Falha ao persistir memória (${userId}):`, err.message);
    }
}

function normalizeMessages(messages) {
    return (messages || [])
        .filter((m) => m && typeof m.content === 'string')
        .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || ''),
        }));
}

function buildConversationId(seed, userId) {
    if (typeof seed === 'string' && seed.trim()) return seed.trim();
    const userPart = userId ? String(userId) : 'anon';
    return `taila-client-${userPart}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildUserContextBlock(context = {}) {
    const lines = [];
    if (context.userName) lines.push(`- Nome do cliente: ${context.userName}`);
    if (context.userEmail) lines.push(`- Email: ${context.userEmail}`);
    if (context.userRole) lines.push(`- Papel: ${context.userRole}`);
    if (context.companyName) lines.push(`- Empresa: ${context.companyName}`);
    if (context.taskCoinsBalance !== undefined) lines.push(`- Saldo de Task Coins: ${context.taskCoinsBalance}`);
    if (!lines.length) return '';
    return `\n\n## CONTEXTO DO CLIENTE LOGADO\n${lines.join('\n')}\n\nUse essas informações para personalizar a conversa. Trate pelo primeiro nome sempre.`;
}

async function generateViaOpenAI(messages, context = {}) {
    const client = getOpenAIClient();
    const basePrompt = await loadSystemPrompt();
    const userContext = buildUserContextBlock(context);
    const systemPrompt = basePrompt + userContext;
    const conversationId = buildConversationId(context.conversationId, context.userId);

    // Carregar histórico persistente do usuário
    const memory = await loadUserMemory(context.userId);
    const historyMessages = memory.turns.slice(-MEMORY_TURNS * 2);

    // Combinar: histórico persistente + mensagens da sessão atual
    const currentMessages = normalizeMessages(messages);
    const hydrated = [...historyMessages, ...currentMessages];

    // Deduplicar: se a última msg da sessão já está no histórico, não repetir
    const seen = new Set();
    const deduped = [];
    for (const msg of hydrated) {
        const key = `${msg.role}::${msg.content}`;
        if (!seen.has(key)) {
            seen.add(key);
            deduped.push(msg);
        }
    }

    const input = [
        { role: 'system', content: systemPrompt },
        ...deduped,
    ];

    console.log(`🤖 [TAILA Client] OpenAI: ${deduped.length} msg(s) total (hist=${historyMessages.length}, atual=${currentMessages.length}), model=${OPENAI_MODEL}`);

    const raw = await client.responses.create({
        model: OPENAI_MODEL,
        input,
        max_output_tokens: MAX_TOKENS,
    });

    const reply = extractResponseText(raw).trim();
    if (!reply) {
        throw new Error('[TAILA Client] Resposta vazia do modelo');
    }

    // Persistir: última pergunta do user + resposta da Taila
    const lastUserMsg = currentMessages.filter((m) => m.role === 'user').pop();
    if (lastUserMsg && context.userId) {
        memory.turns.push(lastUserMsg);
        memory.turns.push({ role: 'assistant', content: reply });
        await saveUserMemory(context.userId, memory);
    }

    return {
        success: true,
        reply,
        conversationId,
        strategy: 'openai_responses',
        model: OPENAI_MODEL,
    };
}

export async function generateClientResponse(messages, context = {}) {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
        throw new Error('[TAILA Client] Array de mensagens é obrigatório');
    }
    return await generateViaOpenAI(messages, context);
}

export function getWelcomeMessage(userName) {
    const name = userName ? `, ${userName}` : '';
    return {
        success: true,
        reply: `Oi${name}! Eu sou a Taila, sua mentora de marketing aqui na Taskdun.|||Estou aqui pra te ajudar com estratégias, tirar dúvidas sobre o sistema e dar aquele suporte que você precisa.|||Como posso te ajudar hoje?`,
        strategy: 'openai_responses',
    };
}

export async function clearUserMemory(userId) {
    try {
        await fsPromises.unlink(memoryFilePath(userId));
        return { success: true };
    } catch {
        return { success: true, note: 'memoria já vazia' };
    }
}

export function getStrategy() {
    return {
        active: 'openai_responses',
        openai: {
            configured: Boolean(OPENAI_API_KEY),
            model: OPENAI_MODEL,
            baseURL: OPENAI_BASE_URL || null,
            memoryTurns: MEMORY_TURNS,
            memoryDir: MEMORY_DIR,
        },
    };
}

console.log(`🤖 [TAILA Client] Estratégia: OpenAI Responses (${OPENAI_MODEL}) | memória: ${MEMORY_TURNS} trocas/user`);

export default { generateClientResponse, getWelcomeMessage, getStrategy, clearUserMemory };
