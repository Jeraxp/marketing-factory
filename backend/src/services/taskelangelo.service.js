import { queryDesignRAG } from '../config/designRAG-simple.js';
import { createLLMText } from '../utils/llm-compat.js';
import { createAgentLLMClient } from '../config/llmProvider.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function readPromptFile(promptFilename) {
    const candidates = [
        process.env.TASKDUN_PROMPTS_DIR
            ? path.join(process.env.TASKDUN_PROMPTS_DIR, promptFilename)
            : null,
        path.join(__dirname, '../../prompts', promptFilename), // backend/prompts (preferencial)
        path.join(__dirname, '../../../prompts', promptFilename), // /app/prompts (Docker)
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
            // keep trying
        }
    }
    throw new Error(`Não foi possível localizar ${promptFilename} em: ${candidates.join(', ')}`);
}

// Carregar prompt-mestre do Taskelangelo dinamicamente (sem derrubar o backend)
let TASKELANGELO_SYSTEM_PROMPT = '';
try {
    TASKELANGELO_SYSTEM_PROMPT = await readPromptFile('prompt_taskelangelo.md');
} catch (error) {
    console.error('⚠️  Erro ao carregar prompt_taskelangelo.md:', error);
    TASKELANGELO_SYSTEM_PROMPT = 'Você é Taskelangelo, diretor de arte e designer da Taskdun.';
}

const taskelangeloLLM = createAgentLLMClient({
    agentName: 'taskelangelo',
    openaiModelEnv: 'OPENAI_TASKELANGELO_MODEL',
    defaultOpenAIModel: 'gpt-5.3-chat-latest'
});
const taskelangeloClient = taskelangeloLLM.client;
const TASKELANGELO_MODEL = taskelangeloLLM.model;

function normalizeTemperatureForModel(modelName, requestedTemperature, fallback = 1.0) {
    const explicitRequested = requestedTemperature !== undefined &&
        requestedTemperature !== null &&
        String(requestedTemperature).trim() !== '';
    const safeFallback = Number.isFinite(fallback) ? fallback : 1.0;
    const raw = Number(requestedTemperature);
    const safe = Number.isFinite(raw) ? raw : safeFallback;
    const normalizedModel = String(modelName || '').toLowerCase();

    // GPT-5 family currently only supports default temperature=1.
    if (normalizedModel.startsWith('gpt-5')) {
        if (explicitRequested && safe !== 1.0) {
            console.warn(`⚠️ ${modelName} só suporta temperature=1. Ignorando valor ${safe}.`);
        }
        return 1.0;
    }

    // Clamp for broader compatibility.
    return Math.min(2, Math.max(0, safe));
}

const TASKELANGELO_TEMPERATURE = normalizeTemperatureForModel(
    TASKELANGELO_MODEL,
    process.env.TASKELANGELO_TEMPERATURE,
    1.0
);
const TASKELANGELO_REPAIR_TEMPERATURE = normalizeTemperatureForModel(
    TASKELANGELO_MODEL,
    process.env.TASKELANGELO_REPAIR_TEMPERATURE,
    0.4
);
console.log(`🤖 Taskelangelo provider: ${taskelangeloLLM.provider} | model: ${TASKELANGELO_MODEL}`);

function unwrapPenseEnvelope(payload = {}) {
    let current = payload?.data || payload?.pense?.data || payload?.pense || payload || {};
    if (current?.PENSE && typeof current.PENSE === 'object') current = current.PENSE;
    if (current?.pense && typeof current.pense === 'object') current = current.pense;
    return current && typeof current === 'object' ? current : {};
}

function toTitleCase(text = '') {
    return String(text || '')
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
}

function normalizeCardSuffix(token = '') {
    const raw = String(token || '').toLowerCase();
    if (!raw) return '';
    if (raw === 'ed') return 'E.D.';
    if (raw === 'cta') return 'CTA';
    if (raw === 'dor') return 'Dor';
    if (raw === 'objecao' || raw === 'objecoes' || raw === 'objeção' || raw === 'objeções') return 'Objeções';
    return toTitleCase(raw);
}

function inferCardNameFromKey(rawKey, fallbackIndex = 0) {
    const key = String(rawKey || '').trim().toLowerCase();
    if (!key) return `Card ${fallbackIndex + 1}`;

    // card_1_dor | card-2-ed | card3_cta
    const match = key.match(/card[_\-\s]?(\d+)(?:[_\-\s]?([a-z0-9_]+))?/i);
    if (match) {
        const number = Number(match[1] || fallbackIndex + 1);
        const suffix = normalizeCardSuffix((match[2] || '').replace(/_/g, ' '));
        return suffix ? `Card ${number} - ${suffix}` : `Card ${number}`;
    }

    return `Card ${fallbackIndex + 1}`;
}

function normalizeCardsFromPense(penseData = {}) {
    const candidates = [
        penseData?.Parte_II?.cards_redes_sociais,
        penseData?.Parte_II?.cards,
        penseData?.parte_ii_kit_execucao?.cards_redes_sociais,
        penseData?.parte_ii_kit_execucao?.cards,
        penseData?.parte_ii?.cards_redes_sociais,
        penseData?.parte_ii?.cards,
        penseData?.parte_II?.cards_redes_sociais,
        penseData?.parte_II?.cards,
        penseData?.cards_redes_sociais,
        penseData?.cards
    ];

    for (const source of candidates) {
        if (!source) continue;
        const entries = Array.isArray(source)
            ? source.map((item, index) => [String(index), item])
            : (typeof source === 'object' ? Object.entries(source) : []);

        const normalized = entries
            .filter(([, item]) => item && typeof item === 'object')
            .map(([key, item], index) => {
                const explicitCard = String(item.card || item.card_name || item.nome || '').trim();
                const inferredFromKey = inferCardNameFromKey(key, index);
                const tipo = normalizeCardSuffix(item.tipo || '');
                return {
                    card: explicitCard || inferredFromKey || (tipo ? `Card ${index + 1} - ${tipo}` : `Card ${index + 1}`),
                headline: String(item.headline || item.titulo || '').trim(),
                copy: String(item.copy || item.legenda || item.texto || item.body || '').trim()
                };
            });
        if (normalized.length > 0) return normalized;
    }

    return [];
}

function extractJsonFromText(responseText = '') {
    const text = String(responseText || '').trim();
    if (!text) return null;

    const fenced = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
        try {
            return JSON.parse(fenced[1].trim());
        } catch (err) {
            // keep trying
        }
    }

    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        const candidate = text.slice(firstBrace, lastBrace + 1);
        try {
            return JSON.parse(candidate);
        } catch (err) {
            // keep trying
        }
    }

    return null;
}

function normalizeTextValue(value) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (value && typeof value === 'object') {
        const preferredKeys = [
            'conceito_central',
            'metafora_visual',
            'nome',
            'titulo',
            'title',
            'descricao',
            'description',
            'resumo',
            'texto',
            'manifesto_marca',
            'mecanismo'
        ];
        for (const key of preferredKeys) {
            const candidate = value?.[key];
            if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
        }
        try {
            return JSON.stringify(value);
        } catch {
            return '';
        }
    }
    return '';
}

function shortenText(text = '', maxLen = 280) {
    const normalized = String(text || '').replace(/\s+/g, ' ').trim();
    if (!normalized) return '';
    if (normalized.length <= maxLen) return normalized;
    return `${normalized.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function hasWeakPlaceholderText(text = '') {
    const raw = String(text || '').trim();
    if (!raw) return true;
    const value = raw.toLowerCase();
    return (
        value.includes('em desenvolvimento') ||
        value.includes('sendo definida') ||
        value.includes('visual em processamento') ||
        value.includes('placeholder') ||
        value === 'conceito identificado'
    );
}

function pickFirstMeaningfulText(candidates = []) {
    for (const candidate of candidates) {
        const value = normalizeTextValue(candidate);
        if (!hasWeakPlaceholderText(value)) return value;
    }
    return '';
}

function extractStrategicFoundation(penseData = {}) {
    const manifesto = pickFirstMeaningfulText([
        penseData?.Parte_I?.manifesto_marca,
        penseData?.parte_i_carta_magna?.manifesto_marca,
        penseData?.parte_I?.manifesto_marca,
        penseData?.parte_i?.manifesto_marca
    ]);

    const elementoRaw =
        penseData?.Parte_I?.elemento_disruptivo ||
        penseData?.parte_i_carta_magna?.elemento_disruptivo ||
        penseData?.parte_I?.elemento_disruptivo ||
        penseData?.parte_i?.elemento_disruptivo ||
        null;

    const elementoNome = normalizeTextValue(
        typeof elementoRaw === 'object' ? elementoRaw?.nome || elementoRaw?.title : elementoRaw
    );
    const elementoDescricao = normalizeTextValue(
        typeof elementoRaw === 'object' ? elementoRaw?.descricao || elementoRaw?.description : ''
    );

    const diretrizesTaskelangelo =
        penseData?.parte_iii_diretrizes_siah?.para_taskelangelo ||
        penseData?.Parte_III?.diretrizes_taskelangelo ||
        penseData?.parte_III?.diretrizes_taskelangelo ||
        penseData?.parte_iii?.diretrizes_taskelangelo ||
        {};

    const arquetipoVisual = normalizeTextValue(diretrizesTaskelangelo?.arquetipo_visual);
    const direcaoArte = normalizeTextValue(diretrizesTaskelangelo?.direcao_arte);
    const emocaoChave = normalizeTextValue(diretrizesTaskelangelo?.emocao_chave);

    return {
        manifesto,
        elementoNome,
        elementoDescricao,
        arquetipoVisual,
        direcaoArte,
        emocaoChave
    };
}

function buildFallbackTVIDFromPense(penseData = {}, cards = [], rawResponse = '') {
    const foundation = extractStrategicFoundation(penseData);

    const conceitoCandidates = [
        foundation.elementoNome && foundation.elementoDescricao
            ? `${foundation.elementoNome}: ${foundation.elementoDescricao}`
            : '',
        foundation.elementoDescricao,
        foundation.elementoNome,
        'Arquitetura de simbiose entre inteligência humana e IA para multiplicar resultados.'
    ]
        .map((v) => normalizeTextValue(v))
        .filter((v) => !hasWeakPlaceholderText(v));
    const conceitoCentral = conceitoCandidates[0] || 'Identidade visual derivada do P.E.N.S.E. deste cliente, ainda em afinação.';

    const metaforaCandidates = [
        normalizeTextValue(
            penseData?.Parte_I?.metafora_visual ||
            penseData?.parte_i_carta_magna?.metafora_visual ||
            penseData?.parte_I?.metafora_visual ||
            penseData?.parte_i?.metafora_visual
        ),
        foundation.direcaoArte,
        foundation.arquetipoVisual
            ? `Metáfora visual guiada pelo arquétipo ${foundation.arquetipoVisual}, com foco em clareza, precisão e autoridade.`
            : '',
        foundation.manifesto
    ]
        .map((v) => normalizeTextValue(v))
        .filter((v) => !hasWeakPlaceholderText(v));
    const metaforaVisual = metaforaCandidates[0] || 'Metáfora visual a ser desenvolvida a partir do arquétipo e direção de arte deste P.E.N.S.E.';

    // Cada card deve ter direção visual DISTINTA — Dor, E.D., Contra-objeção, CTA
    const cardVisualDirections = [
        { mood: 'tension, problem awareness, urgency', style: 'dramatic chiaroscuro lighting, desaturated tones, editorial documentary feel', lens: '35mm f/2, shallow depth of field, eye-level angle' },
        { mood: 'innovation, unique mechanism, transformation', style: 'clean futuristic aesthetic, bright accent colors, product-hero composition', lens: '50mm f/1.4, studio lighting with rim light, slightly low angle for authority' },
        { mood: 'trust, proof, overcoming doubt', style: 'warm human-centric photography, natural light, authentic lifestyle feel', lens: '85mm f/1.8, golden hour, candid framing' },
        { mood: 'action, decision, next step', style: 'bold graphic design, high saturation, strong diagonal composition, call-to-action energy', lens: '24mm f/2.8 wide establishing shot, vibrant studio lighting' }
    ];
    const prompts = cards.slice(0, 4).map((card, index) => {
        const cardName = card.card || `Card ${index + 1}`;
        const headline = card.headline || '';
        const direction = cardVisualDirections[index] || cardVisualDirections[0];
        const prompt = [
            `Create a 1080x1080 Instagram ad for a Brazilian ${foundation.arquetipoVisual || 'professional'} brand.`,
            `Visual mood: ${direction.mood}.`,
            `Style: ${direction.style}.`,
            `Photography/design: ${direction.lens}.`,
            headline ? `Use this exact Brazilian Portuguese headline as the only visible text: "${headline}".` : 'No visible text in the image.',
            'Do not render body copy, paragraph text, CTA blocks, logos, or watermarks.',
            `Color palette must reflect the archetype "${foundation.arquetipoVisual || 'profissional'}" and emotion "${foundation.emocaoChave || 'confiança'}" of this specific niche — never default to dark navy/cyan.`
        ].filter(Boolean).join(' ');

        return {
            card: cardName,
            headline,
            prompt_detalhado: prompt,
            orientacao_tecnica: `1080x1080, ${direction.lens}, ${direction.style}`
        };
    });

    while (prompts.length < 4) {
        const idx = prompts.length + 1;
        prompts.push({
            card: `Card ${idx}`,
            headline: '',
            prompt_detalhado: 'Create a premium 1080x1080 Instagram ad with cinematic lighting, clear visual hierarchy, and no body copy rendered in-image.',
            orientacao_tecnica: '1080x1080, cinematic style'
        });
    }

    return {
        parte_i_filosofia_visual: {
            conceito_central: conceitoCentral,
            metafora_visual: metaforaVisual
        },
        parte_ii_pilares_identidade: {
            paleta_cores: {
                _aviso_fallback: 'Paleta NÃO definida pelo Taskelangelo — revisar antes de entregar ao cliente.',
                base: { hex: '#FFFFFF', uso: 'Placeholder neutro — substituir por cor derivada do arquétipo do cliente.' },
                informacao: { hex: '#666666', uso: 'Placeholder neutro — definir tom de apoio próprio do nicho.' },
                hierarquia: { hex: '#111111', uso: 'Placeholder neutro — definir cor de hierarquia própria do nicho.' },
                acao: { hex: '#999999', uso: 'Placeholder neutro — definir cor de ação própria do nicho.' },
                alerta: { hex: '#CCCCCC', uso: 'Placeholder neutro — definir cor de alerta própria do nicho.' }
            },
            tipografia: {
                fonte_principal: 'A definir conforme arquétipo e nicho do cliente',
                hierarquia_poder: 'Hierarquia a desenvolver pelo Taskelangelo a partir do P.E.N.S.E.'
            }
        },
        parte_iii_arquitetura_experiencia: {
            principios_layout: {
                grid: '8px',
                composicao: 'Feed Instagram 1080x1080 com respiro para headline.'
            },
            componentes: {
                botoes: 'Alto contraste, cantos suaves, foco em CTA.'
            }
        },
        parte_iv_criativos: {
            prompts_ia: prompts
        },
        parte_v_task_pages_design_system: {
            tema_geral: 'Landing premium orientada a conversão com narrativa clara e CTA para chatbot.',
            tokens_interface: {
                cores: {
                    fundo: '#FFFFFF',
                    texto: '#111111',
                    destaque: '#999999',
                    acao: '#999999',
                    superficie: '#F4F4F4'
                },
                tipografia: {
                    titulo: 'A definir',
                    corpo: 'A definir'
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
                    hero: 'gradiente escuro com destaque visual',
                    blocos: 'cartões escuros com borda suave'
                },
                uso_de_imagens: 'Priorizar imagem principal no hero e manter respiro nas seções.'
            },
            componentes_conversao: {
                botao_cta: 'Botão de alto contraste com verbo de ação direto.',
                bloco_prova: 'Lista de prova social e autoridade.',
                bloco_oferta: 'Entregáveis claros e garantia curta.',
                area_ativacao_chatbot: 'Convite explícito para iniciar conversa.'
            },
            diretrizes_responsivas: 'Mobile-first com CTAs de largura total e tipografia legível.'
        },
        metadata_fallback: {
            reason: 'taskelangelo_non_json_response',
            raw_excerpt: String(rawResponse || '').slice(0, 1000)
        }
    };
}

function buildCompactTVIDRepairPrompt(penseData = {}, cards = []) {
    const cardPayload = cards.slice(0, 4).map((card, index) => ({
        card: card?.card || `Card ${index + 1}`,
        headline: card?.headline || ''
    }));

    const elementoDisruptivo =
        penseData?.Parte_I?.elemento_disruptivo ||
        penseData?.parte_i_carta_magna?.elemento_disruptivo ||
        penseData?.parte_I?.elemento_disruptivo ||
        penseData?.parte_i?.elemento_disruptivo ||
        'Simbiose entre inteligência humana e IA para multiplicar resultados.';

    return `Você falhou ao retornar JSON válido.

Agora responda SOMENTE JSON válido, compacto e sem markdown.
Nada de explicações.

Use exatamente esta estrutura:
{
  "parte_i_filosofia_visual": {
    "conceito_central": "texto curto",
    "metafora_visual": "texto curto"
  },
  "parte_ii_pilares_identidade": {
    "paleta_cores": {
      "base": {"hex":"#XXXXXX","uso":"cor base derivada do nicho/arquétipo do cliente"},
      "informacao": {"hex":"#XXXXXX","uso":"cor de apoio derivada do nicho"},
      "hierarquia": {"hex":"#XXXXXX","uso":"cor de hierarquia derivada do nicho"},
      "acao": {"hex":"#XXXXXX","uso":"cor de CTA derivada do nicho"},
      "alerta": {"hex":"#XXXXXX","uso":"cor de alerta derivada do nicho"}
    },
    "tipografia": {
      "fonte_principal":"família tipográfica adequada ao arquétipo",
      "hierarquia_poder":"..."
    }
  },
  "parte_iii_arquitetura_experiencia": {
    "principios_layout": {"grid":"8px","composicao":"..."},
    "componentes": {"botoes":"..."}
  },
  "parte_iv_criativos": {
    "prompts_ia": [
      {"card":"Card 1 - Dor","headline":"...","prompt_detalhado":"...","orientacao_tecnica":"..."},
      {"card":"Card 2 - E.D.","headline":"...","prompt_detalhado":"...","orientacao_tecnica":"..."},
      {"card":"Card 3 - Objeções","headline":"...","prompt_detalhado":"...","orientacao_tecnica":"..."},
      {"card":"Card 4 - CTA","headline":"...","prompt_detalhado":"...","orientacao_tecnica":"..."}
    ]
  },
  "parte_v_task_pages_design_system": {
    "tema_geral":"...",
    "tokens_interface":{"cores":{},"tipografia":{},"espacamento":{},"raio":{},"sombra":{}},
    "layout_landing":{"ordem_recomendada_secoes":[],"estilo_de_fundos_por_secao":{},"uso_de_imagens":"..."},
    "componentes_conversao":{"botao_cta":"...","bloco_prova":"...","bloco_oferta":"...","area_ativacao_chatbot":"..."},
    "diretrizes_responsivas":"..."
  }
}

Regras obrigatórias:
1) Exatamente 4 prompts em parte_iv_criativos.prompts_ia.
2) Cada prompt_detalhado entre 35 e 90 palavras.
3) APENAS a headline como texto visível na imagem.
4) JSON válido e completo.
5) A paleta e a tipografia DEVEM ser 100% originais, derivadas do arquétipo e do universo semântico deste cliente/nicho. Não reutilize sistemas visuais de SaaS/dashboards genéricos — crie hexes e família tipográfica inéditas para este projeto.

Contexto:
- Elemento disruptivo: ${JSON.stringify(elementoDisruptivo)}
- Cards: ${JSON.stringify(cardPayload)}
`;
}

function ensureTVIDMinimumShape(tvid, fallbackTVID) {
    const safeBase = (tvid && typeof tvid === 'object' && !Array.isArray(tvid)) ? tvid : {};
    const fallback = (fallbackTVID && typeof fallbackTVID === 'object') ? fallbackTVID : {};

    // Only fill TOP-LEVEL sections that are completely missing.
    // NEVER deep-merge palette/typography — that would leak placeholder defaults
    // into a successful Taskelangelo response and force every campaign to look the same.
    const merged = { ...safeBase };
    const sectionsToGuarantee = [
        'parte_i_filosofia_visual',
        'parte_ii_pilares_identidade',
        'parte_iii_arquitetura_experiencia',
        'parte_iv_criativos',
        'parte_v_task_pages_design_system'
    ];
    for (const key of sectionsToGuarantee) {
        if (!merged[key] || typeof merged[key] !== 'object' || Array.isArray(merged[key])) {
            merged[key] = fallback[key] || {};
        }
    }

    const fallbackPrompts = Array.isArray(fallback?.parte_iv_criativos?.prompts_ia)
        ? fallback.parte_iv_criativos.prompts_ia
        : [];
    const parsedPrompts = Array.isArray(merged?.parte_iv_criativos?.prompts_ia)
        ? merged.parte_iv_criativos.prompts_ia
        : [];

    const normalizedPrompts = parsedPrompts
        .map((item, index) => ({
            card: item?.card || fallbackPrompts[index]?.card || `Card ${index + 1}`,
            headline: item?.headline || fallbackPrompts[index]?.headline || '',
            prompt_detalhado: item?.prompt_detalhado || fallbackPrompts[index]?.prompt_detalhado || '',
            orientacao_tecnica: item?.orientacao_tecnica || fallbackPrompts[index]?.orientacao_tecnica || ''
        }))
        .filter((item) => String(item.prompt_detalhado || '').trim());

    while (normalizedPrompts.length < 4) {
        const idx = normalizedPrompts.length;
        if (fallbackPrompts[idx]) {
            normalizedPrompts.push(fallbackPrompts[idx]);
        } else {
            normalizedPrompts.push({
                card: `Card ${idx + 1}`,
                headline: '',
                prompt_detalhado: 'Create a premium 1080x1080 Instagram ad with cinematic lighting and one headline only.',
                orientacao_tecnica: '1080x1080, cinematic style'
            });
        }
    }

    merged.parte_iv_criativos.prompts_ia = normalizedPrompts.slice(0, 4);

    const filosofiaAtual = merged?.parte_i_filosofia_visual || {};
    const filosofiaFallback = fallback?.parte_i_filosofia_visual || {};
    let conceitoCentral = normalizeTextValue(filosofiaAtual?.conceito_central);
    let metaforaVisual = normalizeTextValue(filosofiaAtual?.metafora_visual);
    const fallbackConceito = normalizeTextValue(filosofiaFallback?.conceito_central);
    const fallbackMetafora = normalizeTextValue(filosofiaFallback?.metafora_visual);

    if (hasWeakPlaceholderText(conceitoCentral)) {
        conceitoCentral = fallbackConceito;
    }
    if (hasWeakPlaceholderText(metaforaVisual)) {
        metaforaVisual = fallbackMetafora;
    }

    merged.parte_i_filosofia_visual = {
        ...filosofiaAtual,
        conceito_central: conceitoCentral || 'Conceito visual a desenvolver a partir do P.E.N.S.E. deste cliente.',
        metafora_visual: metaforaVisual || 'Metáfora visual a desenvolver a partir do arquétipo deste cliente.'
    };

    return merged;
}

/**
 * Gera o Task Visual ID (TVID) completo a partir do P.E.N.S.E.
 * @param {Object} pense - O P.E.N.S.E. gerado pelo Dunner
 * @returns {Promise<Object>} - O TVID estruturado + prompts SDXL
 */
export async function generateTVID(pense) {
    try {
        console.log('🎨 Taskelangelo iniciando forja do TVID...');

        // 🔍 DEBUG + UNWRAP (suporta múltiplos formatos)
        console.log('🔍 DEBUG PENSE INPUT KEYS:', Object.keys(pense || {}));
        const penseData = unwrapPenseEnvelope(pense);
        console.log('🔍 DEBUG PENSE UNWRAPPED KEYS:', Object.keys(penseData));

        // 1. Extrair informações-chave do P.E.N.S.E. v4.2
        // ✅ Validação: Se P.E.N.S.E. não tem diretrizes SIA&H, usar valores padrão
        const diretrizes =
            penseData?.parte_iii_diretrizes_siah?.para_taskelangelo ||
            penseData?.Parte_III?.diretrizes_taskelangelo ||
            penseData?.parte_III?.diretrizes_taskelangelo ||
            penseData?.parte_iii?.diretrizes_taskelangelo ||
            {};
        const arquetipo = diretrizes.arquetipo_visual || 'Contemporâneo e Profissional';
        const emocaoPrimaria = diretrizes.emocao_chave || 'Confiança e Credibilidade';
        const direcaoArte = diretrizes.direcao_arte || 'Visual limpo e focado em conversão';

        // Extrair headlines dos cards para usar nas imagens
        // Extrair headlines dos cards para usar nas imagens
        const cards = normalizeCardsFromPense(penseData);
        const headlines = cards.map(c => c.headline).filter(Boolean);

        console.log(`📖 Arquétipo: ${arquetipo}`);
        console.log(`💭 Emoção Primária: ${emocaoPrimaria}`);
        console.log(`🎨 Direção de Arte: ${direcaoArte}`);

        // 2. Consultar base RAG de design
        const queries = [
            `${arquetipo} ${emocaoPrimaria}`,
            `${direcaoArte}`,
            'grid systems composição',
            'psicologia cores',
            'tipografia hierarquia'
        ];

        console.log('🔍 Consultando base RAG de design...');
        const ragContexts = await Promise.all(
            queries.map(q => queryDesignRAG(q, 2))
        );

        const ragContext = ragContexts.flat().join('\n\n---\n\n');
        console.log(`✅ Contexto RAG obtido (${ragContext.length} caracteres)`);

        // 3. Montar o prompt do usuário
        const userPrompt = buildTaskelangeloUserPrompt(penseData, ragContext, cards);

        console.log('📝 DEBUG: P.E.N.S.E. recebido pelo Taskelangelo:');
        console.log(JSON.stringify(penseData, null, 2).substring(0, 500) + '...');

        // 4. Invocar LLM configurado com o prompt-mestre do Taskelangelo
        console.log(`🤖 Invocando ${taskelangeloLLM.provider}:${TASKELANGELO_MODEL}...`);
        const deployment = TASKELANGELO_MODEL;
        const { text: response } = await createLLMText({
            client: taskelangeloClient,
            deployment,
            messages: [
                { role: 'system', content: TASKELANGELO_SYSTEM_PROMPT },
                { role: 'user', content: userPrompt }
            ],
            maxOutputTokens: 16000,
            temperature: TASKELANGELO_TEMPERATURE
        });

        // 5. Parse do JSON retornado + retry automático se vier texto fora do contrato
        let rawResponseForDiagnostics = String(response || '');
        const fallbackTVID = buildFallbackTVIDFromPense(penseData, cards, rawResponseForDiagnostics);
        let tvid = extractJsonFromText(rawResponseForDiagnostics);
        if (!tvid) {
            console.warn('⚠️ Taskelangelo retornou texto fora do contrato JSON. Tentando reparo automático...');
            const repairInstruction = `${userPrompt}

[NON-NEGOTIABLE OUTPUT CONTRACT]
Return NOW only one valid JSON object and nothing else.
Do not ask questions.
Assume there is no payload size limit.
Do not include markdown fences.
`;

            const { text: repairResponse } = await createLLMText({
                client: taskelangeloClient,
                deployment,
                messages: [
                    { role: 'system', content: TASKELANGELO_SYSTEM_PROMPT },
                    { role: 'user', content: repairInstruction }
                ],
                maxOutputTokens: 16000,
                temperature: TASKELANGELO_REPAIR_TEMPERATURE
            });

            rawResponseForDiagnostics = `${rawResponseForDiagnostics}\n\n[RETRY]\n${String(repairResponse || '')}`;
            tvid = extractJsonFromText(repairResponse);
        }

        if (!tvid) {
            console.warn('⚠️ Taskelangelo retry padrão falhou. Tentando reparo compacto...');
            const compactRepairPrompt = buildCompactTVIDRepairPrompt(penseData, cards);
            const { text: compactRepairResponse } = await createLLMText({
                client: taskelangeloClient,
                deployment,
                messages: [
                    { role: 'system', content: TASKELANGELO_SYSTEM_PROMPT },
                    { role: 'user', content: compactRepairPrompt }
                ],
                maxOutputTokens: 10000,
                temperature: TASKELANGELO_REPAIR_TEMPERATURE
            });
            rawResponseForDiagnostics = `${rawResponseForDiagnostics}\n\n[RETRY_COMPACT]\n${String(compactRepairResponse || '')}`;
            tvid = extractJsonFromText(compactRepairResponse);
        }

        if (!tvid) {
            console.error('❌ Erro ao fazer parse do TVID: Nenhum JSON encontrado após retry');
            tvid = buildFallbackTVIDFromPense(penseData, cards, rawResponseForDiagnostics);
        } else {
            tvid = ensureTVIDMinimumShape(tvid, fallbackTVID);
        }

        console.log('✅ TVID gerado com sucesso!');

        return {
            success: true,
            tvid,
            metadata: {
                timestamp: new Date().toISOString(),
                model: deployment,
                agent: 'TASKELANGELO',
                provider: taskelangeloLLM.provider,
                pense_source: pense.metadata || {}
            }
        };

    } catch (error) {
        console.error('❌ Erro ao gerar TVID:', error);
        throw error;
    }
}

/**
 * Constrói o prompt do usuário para o Taskelangelo
 * @param {Object} pense - O P.E.N.S.E. do Dunner
 * @param {string} ragContext - Contexto da base RAG de design
 * @returns {string} - Prompt formatado
 */
function buildTaskelangeloUserPrompt(pense, ragContext, cards = []) {
    const foundation = extractStrategicFoundation(pense);
    const arquetipo = foundation.arquetipoVisual || 'Contemporâneo e Profissional';
    const emocaoPrimaria = foundation.emocaoChave || 'Confianca e Credibilidade';
    const direcaoArte = foundation.direcaoArte || 'Visual limpo e focado em conversao';

    return `[CONTEXTO RAG - SUA BASE DE CONHECIMENTO DE DESIGN]

${ragContext}

---

[P.E.N.S.E. COMPLETO DO DUNNER]

${JSON.stringify(pense, null, 2)}

---

[CARDS NORMALIZADOS PARA CRIATIVOS]

${JSON.stringify(cards.slice(0, 4), null, 2)}

---

[SUA MISSÃO]

Você recebeu o P.E.N.S.E. completo acima. Leia especialmente:
- **Parte III - Diretrizes SIA&H**: Suas ordens diretas (emoção-chave, arquétipo visual, direção de arte)
- **Parte II - Cards**: As 4 headlines e copys para os quais você criará prompts de imagem (a copy vai para legenda, não para dentro da imagem)

Com base no P.E.N.S.E. e consultando sua BASE RAG (3000+ páginas de design), forje o TVID completo seguindo a estrutura oficial do Task Visual ID.

IMPORTANTE:
✅ Use sua BASE RAG para fundamentar cada decisão (Heller, Müller-Brockmann, Norman, etc)
✅ Cores em HEX (#XXXXXX) com justificativa psicológica
✅ Prompts para IA extensos e técnicos (lente, iluminação, enquadramento)
✅ Retorne APENAS o JSON estruturado
✅ Se faltar alguma informação, assuma valores padrão profissionais e continue
✅ Nunca faça perguntas de confirmação; produza sempre a versão final

⚠️ CRÍTICO - OBRIGATÓRIO:
A seção "parte_iv_criativos.prompts_ia" DEVE conter EXATAMENTE 4 objetos.
Cada objeto DEVE ter:
- "card": nome do card (ex: "Card 1 - Dor")
- "headline": headline do P.E.N.S.E.
- "prompt_detalhado": prompt em INGLÊS, extenso (min 50 palavras), cinematográfico, pensado como ANÚNCIO PARA INSTAGRAM (1080x1080), com APENAS a headline como texto visível
- "orientacao_tecnica": specs (lente, iluminação, composição)

A seção "parte_v_task_pages_design_system" TAMBÉM é obrigatória.
Ela DEVE conter:
- "tema_geral": direção visual da landing
- "tokens_interface": cores, tipografia, espaçamento, raio e sombra
- "layout_landing": ordem_recomendada_secoes, estilo_de_fundos_por_secao, uso_de_imagens
- "componentes_conversao": botão CTA, bloco de prova, bloco de oferta e área de ativação do chatbot
- "diretrizes_responsivas": regras mobile-first para preservar legibilidade e conversão

REGRAS PARA IMAGENS (ATUALIZAÇÃO):
1) O gerador de imagens agora aceita TEXTO NATIVO. Então o prompt NÃO deve dizer "no text", nem incluir "negative prompt: text/letters/words".
2) A HEADLINE deve ser em PORTUGUÊS (Brasil), com ortografia exata, e deve parecer parte do anúncio (fluida com a imagem, não um sticker).
3) APENAS A HEADLINE pode aparecer como texto na imagem. Não inclua corpo de copy, subtítulos, CTA longo, parágrafos ou blocos extras.
4) Oriente tipografia e layout (peso, contraste, posicionamento, respiro, hierarquia) para o feed do Instagram.
5) ASSUMA que o endpoint aceita JSON longo. Nunca pergunte sobre limite de tamanho.

Se "prompts_ia" estiver vazio ou incompleto, A ORQUESTRAÇÃO FALHARÁ.
Gere os 4 prompts baseados nos cards normalizados acima.

DIVERSIDADE VISUAL OBRIGATÓRIA ENTRE OS 4 CARDS:
Cada card tem um gatilho emocional distinto (Dor, E.D., Contra-objeção, CTA) e DEVE ter uma direção visual COMPLETAMENTE DIFERENTE:
- Card Dor: tensão, urgência, problema — iluminação dramática, tons desaturados
- Card E.D.: inovação, mecanismo único — estética futurista/clean, cores de destaque
- Card Contra-objeção: confiança, prova — fotografia humana, luz natural, lifestyle
- Card CTA: ação, decisão — composição gráfica bold, alta saturação, energia
Se os 4 prompts parecerem variações do mesmo template visual, REFAÇA. O gerador de imagens cobrará igual — queremos 4 peças que pareçam um Kit diversificado, não 4 cópias do mesmo conceito.

PALETA E TIPOGRAFIA — REGRAS NÃO-NEGOCIÁVEIS:
✅ Desenvolva uma paleta 100% ÚNICA e específica para ESTE nicho/cliente, derivada do arquétipo "${arquetipo}", da emoção-chave "${emocaoPrimaria}" e da direção de arte "${direcaoArte}". Cada HEX deve ter justificativa psicológica/cultural ligada ao universo do cliente (ex: clínica integrativa → verdes terrosos, dourados quentes; advocacia tributária → azuis profundos, bordô; agro → terracota, ocre).
✅ Escolha uma família tipográfica adequada AO NICHO E AO ARQUÉTIPO (serifa para autoridade tradicional, sans humanista para acolhimento, geométrica para tech, display para luxo). Justifique a escolha e evite clichês de SaaS/dashboard.
✅ Cada projeto = paleta nova, tipografia nova, identidade nova. Repetição é falha de ofício. Se você perceber que está caindo em um padrão "genérico tech moderno" (azul escuro + ciano + branco + sans geométrica), PARE e refaça puxando do universo semântico real do cliente.

Agora, Mestre Taskelangelo, componha.`;
}


/**
 * Extrai prompts SDXL do TVID gerado
 * @param {Object} tvid - TVID gerado pelo Taskelangelo
 * @param {string} clientId - ID do cliente (para naming)
 * @returns {Array<Object>} Array de { name, prompt, params }
 */
export function extractImagePrompts(tvid, clientId = 'unknown') {
    const prompts = [];

    try {
        // Extrair prompts dos cards
        // Extrair prompts dos cards (Adaptado para novo prompt v3)
        // O prompt novo gera em: parte_iv_criativos.prompts_ia
        const creativeSection = tvid.parte_iv_criativos || tvid.parte_iii_pecas_campanha || {};
        const cards = creativeSection.prompts_ia || creativeSection.cards_principais || [];

        cards.forEach((card, index) => {
            // Suporte para chaves do novo prompt (prompt_detalhado) ou antigo (prompt_stable_diffusion)
            const promptText = card.prompt_detalhado || card.prompt_stable_diffusion;

            if (promptText) {
                prompts.push({
                    name: `card-${index + 1}-${sanitizeName(card.card || card.nome || 'card')}`,
                    prompt: promptText,
                    params: {
                        width: 1080,
                        height: 1080,
                        steps: 75, // QUALIDADE MÁXIMA
                        cfg_scale: 8 // FIDELIDADE MÁXIMA
                    },
                    metadata: {
                        cardName: card.nome,
                        cardMessage: card.mensagem
                    }
                });
            }
        });

        // Extrair prompt do avatar (se existir)
        const avatar = tvid.parte_iii_pecas_campanha?.avatar_chatbot;
        if (avatar && avatar.prompt_stable_diffusion) {
            prompts.push({
                name: 'avatar-chatbot',
                prompt: avatar.prompt_stable_diffusion,
                params: {
                    width: 1024,
                    height: 1024,
                    steps: 75, // QUALIDADE MÁXIMA
                    cfg_scale: 9 // FIDELIDADE MÁXIMA para avatar
                },
                metadata: {
                    description: avatar.descricao
                }
            });
        }

        console.log(`📋 Extraídos ${prompts.length} prompts do TVID`);
        return prompts;

    } catch (error) {
        console.error('❌ Erro ao extrair prompts:', error.message);
        return [];
    }
}

/**
 * Gera TVID completo com imagens
 * @param {Object} pense - P.E.N.S.E. do Dunner
 * @param {string} clientId - ID do cliente
 * @param {boolean} generateImages - Se deve gerar imagens (default: true)
 * @returns {Promise<Object>} TVID com imagens
 */
// generateTVIDWithImages removed - Nexus handles image generation now via OpenAI
