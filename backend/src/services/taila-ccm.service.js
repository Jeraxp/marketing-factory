/**
 * TAILA CCM 1.0 SV - Site Version
 *
 * Estratégia única: OpenAI Responses API (sem dependência Azure).
 */

import OpenAI from 'openai';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractResponseText } from '../utils/llm-compat.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || '').trim();
const OPENAI_BASE_URL = String(process.env.OPENAI_BASE_URL || '').trim();
const OPENAI_MODEL = String(
    process.env.OPENAI_TAILA_CCM_MODEL ||
    process.env.OPENAI_DEFAULT_MODEL ||
    'gpt-5.1-chat-latest'
).trim();
const MAX_TOKENS = parseInt(process.env.TAILA_CCM_MAX_TOKENS || '800', 10);

let _openaiClient = null;
let _systemPrompt = '';

function getOpenAIClient() {
    if (_openaiClient) return _openaiClient;
    if (!OPENAI_API_KEY) {
        throw new Error('[TAILA CCM] OPENAI_API_KEY não configurada');
    }
    _openaiClient = OPENAI_BASE_URL
        ? new OpenAI({ apiKey: OPENAI_API_KEY, baseURL: OPENAI_BASE_URL })
        : new OpenAI({ apiKey: OPENAI_API_KEY });
    return _openaiClient;
}

async function loadSystemPrompt() {
    if (_systemPrompt) return _systemPrompt;

    const candidates = [
        process.env.TAILA_CCM_PROMPT_PATH,
        path.join(__dirname, '../../../prompts/prompt_taila_ccm.md'),
        path.join(process.cwd(), 'prompts', 'prompt_taila_ccm.md'),
    ].filter(Boolean);

    for (const p of candidates) {
        try {
            _systemPrompt = await fs.readFile(p, 'utf-8');
            console.log(`✅ [TAILA CCM] Prompt carregado: ${p}`);
            return _systemPrompt;
        } catch {
            // try next
        }
    }

    console.warn('⚠️ [TAILA CCM] prompt_taila_ccm.md não encontrado, usando fallback');
    _systemPrompt = 'Você é Taila, Concierge de Mentes Criativas da Taskdun. Responda sempre em português do Brasil com empatia e objetividade.';
    return _systemPrompt;
}

function normalizeMessages(messages) {
    return (messages || [])
        .filter((m) => m && typeof m.content === 'string')
        .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || ''),
        }));
}

function buildConversationId(seed) {
    if (typeof seed === 'string' && seed.trim()) return seed.trim();
    return `taila-site-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function generateViaOpenAI(messages, context = {}) {
    const client = getOpenAIClient();
    const systemPrompt = await loadSystemPrompt();
    const conversationId = buildConversationId(context.conversationId);
    const input = [
        { role: 'system', content: systemPrompt },
        ...normalizeMessages(messages),
    ];

    console.log(`🤖 [TAILA CCM] OpenAI: ${messages.length} mensagem(ns), model=${OPENAI_MODEL}`);

    const raw = await client.responses.create({
        model: OPENAI_MODEL,
        input,
        max_output_tokens: MAX_TOKENS,
    });

    const reply = extractResponseText(raw).trim();
    if (!reply) {
        throw new Error('[TAILA CCM] Resposta vazia do modelo');
    }

    return {
        success: true,
        reply,
        conversationId,
        strategy: 'openai_responses',
    };
}

export async function generateCCMResponse(messages, context = {}) {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
        throw new Error('[TAILA CCM] Array de mensagens é obrigatório');
    }
    return await generateViaOpenAI(messages, context);
}

export function getWelcomeMessage() {
    return {
        success: true,
        reply: 'Oi! Eu sou a Taila, Concierge de Mentes Criativas da Taskdun. Como posso te chamar?',
        strategy: 'openai_responses',
    };
}

export function getStrategy() {
    return {
        active: 'openai_responses',
        openai: {
            configured: Boolean(OPENAI_API_KEY),
            model: OPENAI_MODEL,
            baseURL: OPENAI_BASE_URL || null,
        },
    };
}

console.log(`🤖 [TAILA CCM] Estratégia: OpenAI Responses (${OPENAI_MODEL})`);

export default { generateCCMResponse, getWelcomeMessage, getStrategy };
