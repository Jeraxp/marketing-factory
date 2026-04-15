import React, { useState } from 'react';
import {
    MousePointer2, Copy, Maximize2, X, ArrowRight,
    Monitor, Bot, Share2, BarChart, Construction, CheckCircle2,
    Palette, Type, Layout, Film, Target, AlertTriangle,
    Download, Image as ImageIcon, Rocket, Layers, Check,
    Send, RefreshCw, Zap, Camera, Upload, Shield, Lock, Loader2, ExternalLink
} from 'lucide-react';
import Modal from '../components/Modal';
import ChatWidget from '../components/ChatWidget';
import {
    fetchPense,
    fetchTvid,
    API_URL,
    getClient,
    listMetaAdAccounts,
    getMetaAnalystReport,
    getMetaAnalystSummary,
    getMetaConnection,
    launchMetaCampaign,
    previewMetaLaunch,
    syncMetaInsights,
    updateClient,
    getTypebotThemeConfig,
    updateTypebotThemeConfig,
    uploadClientTypebotAvatar,
    resolveTaskPageDomain,
    connectMetaClient
} from '../services/api';
import { useAuth } from '../context/AuthContext';

type Tab = 'pense' | 'visual_id' | 'digital' | 'pages' | 'bot';
type VisualTab = 'concept' | 'system' | 'ads';

interface TaskmediaProps {
    onBack: () => void;
    selectedClientId?: string | null;
}

// --- MOCK DATA FROM JSON FILES ---

const mockPenseData = {
    "success": true,
    "cliente": {
        "nome_empresa": "Tech Solutions",
        "segmento": "Ricardo Alves"
    },
    "pense": {
        "data": {
            "parte_i_carta_magna": {
                "manifesto_marca": "Em um mundo onde empresas morrem sufocadas por seus próprios processos, existe um caminho diferente. Não prometemos milagres instantâneos - isso é para amadores. Prometemos algo mais valioso: a transformação científica do seu negócio em uma máquina de crescimento previsível. Enquanto outros vendem sonhos, nós entregamos sistemas. Enquanto eles falam de 'hacks' rápidos, nós construímos legados. Porque acreditamos que verdadeira revolução não vem de sorte ou tentativa e erro - vem de método, ciência e compromisso implacável com resultados reais.",
                "elemento_disruptivo": "Nossa Metodologia Tríplice combina análise profunda de mercado, princípios avançados de neuromarketing e implementação assistida semanal em um sistema único de 90 dias. Não é consultoria. Não é curso. É um laboratório de transformação empresarial onde cada variável é controlada, cada resultado é medido e cada vitória é replicável. É a ciência do crescimento previsível.",
                "analise_mercado": {
                    "oceano_vermelho": "O mercado atual é um campo de batalha sangrento onde 'especialistas' vendem promessas vazias de resultados rápidos. Empresas gastam fortunas em soluções fragmentadas, consultores que nunca operaram negócios reais e metodologias genéricas que ignoram as particularidades de cada setor. É uma guerra de preços baixos e promessas altas, onde todos perdem - especialmente o cliente.",
                    "oceano_azul": "Criamos um novo espaço de mercado: o primeiro sistema de transformação empresarial que combina ciência comportamental, tecnologia e acompanhamento humano. Eliminamos a promessa de resultados mágicos. Reduzimos a dependência de 'guru único'. Elevamos o compromisso com métricas reais. Criamos um novo padrão de implementação assistida semanal. O resultado? Um oceano azul onde a competição se torna irrelevante porque ninguém mais oferece esta combinação única de método + ciência + acompanhamento."
                }
            },
            "parte_ii_kit_execucao": {
                "roteiro_video": {
                    "titulo": "A Ciência Por Trás do Crescimento Previsível",
                    "duracao": "90 segundos",
                    "cena_abertura": "Tela dividida mostrando dois empresários. À esquerda, um frustrado cercado por planilhas caóticas. À direita, outro analisando dashboards organizados com satisfação.",
                    "dialogos": [
                        "Voz em off: 'Existe uma diferença fundamental entre empresas que crescem por acaso... e empresas que crescem por design.'",
                        "Empresário frustrado: 'Já tentamos de tudo. Consultores, cursos, métodos milagrosos...'",
                        "Voz em off: 'O problema não é você. É o sistema quebrado de soluções rápidas que o mercado vende.'",
                        "Cena mostra nossa metodologia tríplice em ação, com equipe analisando dados",
                        "Voz em off: 'Apresentamos a primeira metodologia que transforma seu negócio em uma máquina de crescimento previsível em 90 dias.'",
                        "Cliente satisfeito: 'Pela primeira vez, temos um sistema que realmente funciona.'"
                    ]
                }
            }
        }
    }
};

const mockTvidData = {
    "tvid": {
        "data": {
            "parte_i_filosofia_visual": {
                "conceito_central": "Precisão Suíça em Cada Pixel. Design que transmite solidez institucional e competência científica através de elementos visuais meticulosamente calculados.",
                "metafora_visual": "Cofre-Forte Suíço: A fusão perfeita entre segurança absoluta e precisão relojoeira. Cada elemento visual ecoa a sensação de estar dentro de uma instituição financeira de elite em Zurique."
            },
            "parte_ii_pilares_identidade": {
                "paleta_cores": {
                    "base": {
                        "hex": "#1B2B44",
                        "nome": "Azul Cofre-Forte",
                        "uso": "Cor dominante para fundos, transmitindo profundidade institucional e confiabilidade (Heller)"
                    },
                    "informacao": {
                        "hex": "#E5E9F0",
                        "nome": "Platina Premium",
                        "uso": "Textos principais e dados, oferecendo máxima legibilidade com elegância (Lupton)"
                    },
                    "hierarquia": {
                        "hex": "#B8995F",
                        "nome": "Dourado Institucional",
                        "uso": "Títulos e elementos de destaque, evocando premium sem ostentação (Heller)"
                    },
                    "acao": {
                        "hex": "#2E5C8A",
                        "nome": "Azul Executivo",
                        "uso": "CTAs e elementos interativos, inspirado em private banking (Norman)"
                    },
                    "alerta": {
                        "hex": "#A3824F",
                        "nome": "Âmbar Noble",
                        "uso": "Alertas e destaques urgentes, mais sutil que vermelho tradicional"
                    }
                },
                "tipografia": {
                    "fonte_principal": {
                        "familia": "Gotham",
                        "pesos": [
                            "400",
                            "500",
                            "700"
                        ],
                        "uso_titulos": "Gotham Bold 700 para títulos, tracking -10, sempre em caixa alta",
                        "uso_corpo": "Gotham Book 400 para texto corrido, leading 150% para máxima legibilidade"
                    },
                    "hierarquia_poder": "Gotham domina toda comunicação. Headlines sempre em Bold 700, subtítulos em Medium 500, corpo em Book 400. Nunca misturar com outras famílias para manter autoridade institucional."
                }
            },
            "parte_iii_arquitetura_experiencia": {
                "principios_layout": {
                    "grid": "Grid base 8px seguindo Müller-Brockmann para precisão matemática",
                    "composicao": "Layout simétrico e centrado, inspirado em relatórios bancários suíços. Margens generosas (mínimo 64px) para criar sensação de exclusividade"
                },
                "componentes": {
                    "botoes": {
                        "tipo": "Primário (sólido #2E5C8A), Secundário (outline #B8995F), Terciário (ghost #E5E9F0)",
                        "coloracao": "Sempre monocromático dentro da família de azuis/dourados",
                        "formato": "Bordas levemente arredondadas (4px), sombra sutil para profundidade"
                    },
                    "estilo_elementos": "Cards com moldura dourada sutil (1px #B8995F), backgrounds em gradientes suaves do azul base, ícones monocromáticos em dourado institucional"
                }
            }
        }
    }
};

const mockCampaigns = [
    {
        id: 1,
        title: "Campanha Awareness: Autoridade",
        stage: "Topo de Funil",
        image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=2670&auto=format&fit=crop",
        copy: "Headline: Sua empresa cresce por acaso ou por design?\n\nBody: A maioria dos empresários vive apagando incêndios. Mas existe um grupo seleto que opera com a precisão de um cofre-forte suíço. \n\nDescubra a metodologia que transformou caos em crescimento previsível. \n\nClique em Saiba Mais.",
        status: "Ready"
    },
    {
        id: 2,
        title: "Campanha Conversão: A Ciência",
        stage: "Fundo de Funil",
        image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=2670&auto=format&fit=crop",
        copy: "Headline: Pare de adivinhar. Comece a escalar.\n\nBody: Resultados inconsistentes são sintomas de um sistema quebrado. Nossa Metodologia Tríplice não é mágica. É ciência comportamental aplicada ao seu faturamento.\n\nAgende sua sessão estratégica gratuita e veja os números mudarem.",
        status: "Ready"
    }
];

type CampaignLifecycleStatus = 'rascunho' | 'revisao' | 'aprovada' | 'lancada';

const STATUS_META: Record<CampaignLifecycleStatus, { label: string; tone: string }> = {
    rascunho: { label: 'Rascunho', tone: 'bg-gray-800 text-gray-200 border-gray-700' },
    revisao: { label: 'Revisão', tone: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    aprovada: { label: 'Aprovada', tone: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
    lancada: { label: 'Lançada', tone: 'bg-green-500/15 text-green-300 border-green-500/30' }
};

const normalizeCampaignStatus = (rawStatus: unknown): CampaignLifecycleStatus => {
    const normalized = String(rawStatus || '').trim().toLowerCase();
    if (normalized === 'rascunho') return 'rascunho';
    if (normalized === 'aprovada') return 'aprovada';
    if (normalized === 'lancada') return 'lancada';
    return 'revisao';
};

type PenseCardCopy = {
    headline: string;
    copy: string;
};

const pickFirstNonEmpty = (...values: any[]): string => {
    for (const value of values) {
        if (typeof value === 'string' && value.trim()) return value.trim();
        if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    }
    return '';
};

const toDisplayText = (value: any, fallback = ''): string => {
    if (typeof value === 'string') return value.trim() || fallback;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (typeof value === 'boolean') return value ? 'Sim' : 'Não';

    if (Array.isArray(value)) {
        const items = value
            .map((item) => toDisplayText(item, ''))
            .map((item) => item.trim())
            .filter(Boolean);
        return items.length ? items.join(' | ') : fallback;
    }

    if (value && typeof value === 'object') {
        const preferred = pickFirstNonEmpty(
            value.descricao,
            value.description,
            value.nome,
            value.name,
            value.texto,
            value.text,
            value.valor,
            value.value
        );
        if (preferred) return preferred;

        try {
            return JSON.stringify(value);
        } catch {
            return fallback;
        }
    }

    return fallback;
};

const toDisplayList = (value: any): string[] => {
    if (Array.isArray(value)) {
        return value
            .map((item) => toDisplayText(item, ''))
            .map((item) => item.trim())
            .filter(Boolean);
    }
    const single = toDisplayText(value, '').trim();
    return single ? [single] : [];
};

const toDisplayColorHex = (value: any, fallback = '#1f2937'): string => {
    const raw = toDisplayText(value, '').trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw)) {
        return raw;
    }
    return fallback;
};

const normalizeCardsCollection = (collection: any): any[] => {
    if (Array.isArray(collection)) return collection;
    if (collection && typeof collection === 'object') return Object.values(collection);
    return [];
};

const extractCardsCopyFromPense = (pensePayload: any): PenseCardCopy[] => {
    const candidates = [
        pensePayload?.data?.parte_ii_kit_execucao?.cards_redes_sociais,
        pensePayload?.data?.parte_ii_kit_execucao?.cards,
        pensePayload?.data?.Parte_II?.cards_redes_sociais,
        pensePayload?.data?.Parte_II?.cards,
        pensePayload?.parte_ii_kit_execucao?.cards_redes_sociais,
        pensePayload?.parte_ii_kit_execucao?.cards,
        pensePayload?.Parte_II?.cards_redes_sociais,
        pensePayload?.Parte_II?.cards,
        pensePayload?.cards_redes_sociais,
        pensePayload?.cards
    ];

    const rawCards = candidates
        .map(normalizeCardsCollection)
        .find((cards) => cards.length > 0) || [];

    return rawCards.map((raw: any) => {
        const headline = pickFirstNonEmpty(
            raw?.headline,
            raw?.titulo,
            raw?.title,
            raw?.heading,
            raw?.copy_headline,
            raw?.copy?.headline
        );

        const copy = pickFirstNonEmpty(
            raw?.copy,
            raw?.texto,
            raw?.text,
            raw?.body,
            raw?.legenda,
            raw?.descricao,
            raw?.description,
            raw?.copy_body,
            raw?.copy?.body
        );

        return { headline, copy };
    });
};

const buildCardCopyText = (cardData?: Partial<PenseCardCopy>): string => {
    const headline = String(cardData?.headline || '').trim();
    const copy = String(cardData?.copy || '').trim();

    if (headline && copy) return `${headline}\n\n${copy}`;
    if (headline) return headline;
    if (copy) return copy;
    return 'Em processamento...';
};

const readPath = (source: any, pathKey: string) => {
    return String(pathKey || '')
        .split('.')
        .filter(Boolean)
        .reduce((acc: any, key: string) => {
            if (!acc || typeof acc !== 'object') return undefined;
            return acc[key];
        }, source);
};

const pickFirstStringFromPaths = (source: any, paths: string[]): string => {
    for (const pathKey of paths) {
        const value = readPath(source, pathKey);
        if (typeof value === 'string' && value.trim()) return value.trim();
        if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    }
    return '';
};

const resolveTaskPagesOutput = (raw: any, toAbsoluteUrl: (rawUrl: string) => string) => {
    if (!raw) return null;

    const fromPaths = [
        '',
        'task_pages',
        'taskPages',
        'landing_page',
        'landingPage',
        'page',
        'pages',
        'data.task_pages',
        'data.taskPages',
        'data.landing_page',
        'data.landingPage',
        'data.page',
        'data.pages'
    ];

    const pool: any[] = [];
    for (const pathKey of fromPaths) {
        const candidate = pathKey ? readPath(raw, pathKey) : raw;
        if (!candidate) continue;
        if (Array.isArray(candidate)) {
            pool.push(...candidate);
            continue;
        }
        if (Array.isArray(candidate?.items)) {
            pool.push(...candidate.items);
            continue;
        }
        if (Array.isArray(candidate?.data?.items)) {
            pool.push(...candidate.data.items);
            continue;
        }
        pool.push(candidate);
    }

    for (const entry of pool) {
        if (!entry) continue;

        if (typeof entry === 'string') {
            const url = toAbsoluteUrl(entry);
            if (!url) continue;
            return {
                title: 'Task Page',
                status: 'published',
                provider: 'task_pages',
                publicUrl: url,
                previewUrl: url,
                editorUrl: '',
                updatedAt: '',
                raw: entry
            };
        }

        if (typeof entry !== 'object') continue;

        const data = entry?.data && typeof entry.data === 'object' ? entry.data : entry;
        const source = [data, entry].find((item) => item && typeof item === 'object') || {};

        const title = pickFirstStringFromPaths(source, [
            'title',
            'name',
            'page_name',
            'pageName',
            'landing_name',
            'landingName',
            'metadata.title'
        ]) || 'Task Page';

        const status = pickFirstStringFromPaths(source, [
            'status',
            'state',
            'publish_status',
            'publishStatus',
            'metadata.status'
        ]) || 'processing';

        const provider = pickFirstStringFromPaths(source, [
            'provider',
            'engine',
            'metadata.provider'
        ]) || 'task_pages';

        const publicUrl = toAbsoluteUrl(
            pickFirstStringFromPaths(source, [
                'public_url',
                'publicUrl',
                'url',
                'page_url',
                'pageUrl',
                'live_url',
                'liveUrl',
                'published_url',
                'publishedUrl',
                'links.public',
                'links.live',
                'deployment.url',
                'deploy.url'
            ])
        );

        const previewUrl = toAbsoluteUrl(
            pickFirstStringFromPaths(source, [
                'preview_url',
                'previewUrl',
                'test_url',
                'testUrl',
                'viewer_url',
                'viewerUrl',
                'embed_url',
                'embedUrl',
                'sandbox_url',
                'sandboxUrl',
                'links.preview',
                'links.viewer'
            ])
        ) || publicUrl;

        const editorUrl = toAbsoluteUrl(
            pickFirstStringFromPaths(source, [
                'editor_url',
                'editorUrl',
                'manage_url',
                'manageUrl',
                'admin_url',
                'adminUrl',
                'links.editor'
            ])
        );
        const companyLogoUrl = toAbsoluteUrl(
            pickFirstStringFromPaths(source, [
                'company_logo_url',
                'companyLogoUrl',
                'logo_url',
                'logoUrl',
                'branding.logo_url',
                'branding.logoUrl'
            ])
        );

        const updatedAt = pickFirstStringFromPaths(source, [
            'updated_at',
            'updatedAt',
            'metadata.updated_at',
            'metadata.updatedAt',
            'timestamp'
        ]);

        const directClientSegment = pickFirstStringFromPaths(source, [
            'client_segment',
            'clientSegment',
            'metadata.client_segment',
            'metadata.clientSegment'
        ]);

        const extractClientSegmentFromUrl = (urlRaw: string) => {
            const value = String(urlRaw || '').trim();
            if (!value) return '';
            const match = value.match(/\/api\/pages\/([^/]+)\//i);
            return match?.[1] ? decodeURIComponent(match[1]) : '';
        };

        const clientSegment =
            directClientSegment ||
            extractClientSegmentFromUrl(publicUrl || '') ||
            extractClientSegmentFromUrl(previewUrl || '');

        const taskbotModeRaw = pickFirstStringFromPaths(source, [
            'taskbot_mode',
            'taskbotMode',
            'chatbot_mode',
            'chatbotMode',
            'metadata.taskbot_mode',
            'metadata.taskbotMode'
        ]);
        const taskbotMode = ['inline', 'bubble', 'both'].includes(String(taskbotModeRaw || '').toLowerCase())
            ? String(taskbotModeRaw || '').toLowerCase()
            : 'inline';

        if (!publicUrl && !previewUrl && !editorUrl) continue;

        return {
            title,
            status,
            provider,
            publicUrl,
            previewUrl,
            editorUrl,
            companyLogoUrl,
            clientSegment,
            taskbotMode,
            updatedAt,
            raw: entry
        };
    }

    return null;
};

const Taskmedia: React.FC<TaskmediaProps> = ({ onBack, selectedClientId }) => {
    const { user } = useAuth();
    const [penseData, setPenseData] = useState<any>(null);
    const [tvidData, setTvidData] = useState<any>(null);
    const [campaigns, setCampaigns] = useState<any[]>(mockCampaigns); // Dynamic campaigns from TVID
    const [chatbotData, setChatbotData] = useState<any>(null); // Dynamic chatbot from orquestração
    const [taskPagesData, setTaskPagesData] = useState<any>(null); // Dynamic task pages output
    const [loading, setLoading] = useState(true);
    const [clientRecord, setClientRecord] = useState<any>(null);
    const [campaignStatus, setCampaignStatus] = useState<CampaignLifecycleStatus>('revisao');
    const [selectedCreativeIds, setSelectedCreativeIds] = useState<number[]>([]);
    const [metaConnection, setMetaConnection] = useState<any>(null);
    const [metaAdAccounts, setMetaAdAccounts] = useState<any[]>([]);
    const [launchPreview, setLaunchPreview] = useState<any>(null);
    const [launchResult, setLaunchResult] = useState<any>(null);
    const [analyticsReport, setAnalyticsReport] = useState<any>(null);
    const [analyticsSummary, setAnalyticsSummary] = useState<any>(null);
    const [analyticsError, setAnalyticsError] = useState<string | null>(null);
    const [launchError, setLaunchError] = useState<string | null>(null);
    const [launchSuccessMessage, setLaunchSuccessMessage] = useState<string | null>(null);
    const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
    const [isAnalyticsModalOpen, setIsAnalyticsModalOpen] = useState(false);
    const [isApprovingCampaign, setIsApprovingCampaign] = useState(false);
    const [isPreviewingLaunch, setIsPreviewingLaunch] = useState(false);
    const [isLaunchingCampaign, setIsLaunchingCampaign] = useState(false);
    const [isConnectingMeta, setIsConnectingMeta] = useState(false);
    const [isLoadingMetaAccounts, setIsLoadingMetaAccounts] = useState(false);
    const [isSyncingAnalytics, setIsSyncingAnalytics] = useState(false);
    const [launchForm, setLaunchForm] = useState({
        accessToken: '',
        adAccountId: '',
        pageId: '',
        instagramActorId: '',
        landingUrl: '',
        dailyBudget: '',
        launchStatus: 'PAUSED'
    });

    // Fallback logic to ensure we don't show "RCA" or generic names if data is missing
    const getBotName = () => {
        return chatbotData?.data?.bot_name || chatbotData?.data?.chatbot_config?.nome || `Assistente ${penseData?.cliente?.nome_empresa || 'Virtual'}`;
    };
    const getBotCompany = () => {
        return chatbotData?.data?.company_name || chatbotData?.data?.chatbot_config?.empresa || penseData?.cliente?.nome_empresa || 'Sua Empresa';
    };

    const chatbotProvider = String(chatbotData?.data?.provider || (chatbotData?.metadata?.typebot ? 'typebot' : '') || '').toLowerCase();
    const isTypebot = chatbotProvider === 'typebot';
    const typebotMeta = chatbotData?.metadata?.typebot || null;
    const typebotPublicId = typebotMeta?.publicId || null;
    const typebotViewerUrl =
        typebotMeta?.viewerUrl ||
        (typebotPublicId ? `https://bot.taskdun.com.br/${typebotPublicId}` : '');
    const typebotApiHost = 'https://bot.taskdun.com.br';
    const typebotEditorUrl =
        typebotMeta?.editorUrl ||
        (typebotMeta?.typebotId ? `https://typebot.taskdun.com.br/pt/typebots/${typebotMeta.typebotId}` : '');
    const typebotId = String(typebotMeta?.typebotId || '').trim() || null;
    const typebotClientId = selectedClientId || null;

    const [activeTab, setActiveTab] = useState<Tab>('pense');
    const [visualTab, setVisualTab] = useState<VisualTab>('concept');
    const [isBotModalOpen, setIsBotModalOpen] = useState(false);
    const [isDevModalOpen, setIsDevModalOpen] = useState(false);
    const [devModuleName, setDevModuleName] = useState('');
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [downloadingCardId, setDownloadingCardId] = useState<number | null>(null);
    const [taskPageLinkCopied, setTaskPageLinkCopied] = useState(false);
    const [taskPageLogoUrl, setTaskPageLogoUrl] = useState('');
    const [taskPageLogoSaving, setTaskPageLogoSaving] = useState(false);
    const [taskPageLogoUploading, setTaskPageLogoUploading] = useState(false);
    const [taskPageLogoMessage, setTaskPageLogoMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [taskPageCustomDomain, setTaskPageCustomDomain] = useState('');
    const [taskPageCustomDomainSaving, setTaskPageCustomDomainSaving] = useState(false);
    const [taskPageCustomDomainMessage, setTaskPageCustomDomainMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [taskPageDomainCheckMessage, setTaskPageDomainCheckMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [taskPagePreviewNonce, setTaskPagePreviewNonce] = useState<number>(Date.now());
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const penseExportRef = React.useRef<HTMLDivElement>(null);
    const visualExportRef = React.useRef<HTMLDivElement>(null);
    const [typebotAvatarUrl, setTypebotAvatarUrl] = useState('');
    const [typebotAvatarName, setTypebotAvatarName] = useState('');
    const [typebotThemeLoading, setTypebotThemeLoading] = useState(false);
    const [typebotThemeSaving, setTypebotThemeSaving] = useState(false);
    const [typebotAvatarUploading, setTypebotAvatarUploading] = useState(false);
    const [typebotThemeMessage, setTypebotThemeMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const typebotAvatarInputRef = React.useRef<HTMLInputElement>(null);
    const taskPageLogoInputRef = React.useRef<HTMLInputElement>(null);

    // Native Chatbot State (Phone Simulator)
    type BotTab = 'overview' | 'install';
    const [botTab, setBotTab] = useState<BotTab>('overview');
    const [chatHistory, setChatHistory] = useState<{ sender: 'bot' | 'user', text: string }[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [botAvatar, setBotAvatar] = useState('https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=2680&auto=format&fit=crop');
    const [isGeneratingKey, setIsGeneratingKey] = useState(false);
    const [keyGenerated, setKeyGenerated] = useState(false);
    const [chatQuestionIndex, setChatQuestionIndex] = useState(0); // Track SPIN question progression
    const [chatThreadId, setChatThreadId] = useState<string>('');
    const chatEndRef = React.useRef<HTMLDivElement>(null);

    const sanitizeOpeningForTaskdunner = (opening: string) => {
        const raw = String(opening || '').trim();
        if (!raw) return `Olá! Sou ${getBotName()}. Como posso te ajudar?`;

        // Se o "abertura" veio poluído com regras internas, não exibir para N2.
        const redFlags = [
            'REGRAS PÉTREAS',
            'MVP WEBCHAT',
            'FLUXO MVP',
            'INTERAÇÃO',
            'PROIBIDO',
            'SYSTEM',
            'PROMPT'
        ];
        const hasInternal = redFlags.some(flag => raw.toUpperCase().includes(flag));
        if (hasInternal) {
            return `Olá! Eu sou ${getBotName()}, assistente de ${getBotCompany()}. Como posso te ajudar hoje?`;
        }

        // Se vier um texto enorme, reduzir ao "cumprimento" (primeira frase curta)
        if (raw.length > 240) {
            const cut = raw.split('\n').map(s => s.trim()).filter(Boolean)[0] || raw;
            return cut.length > 240 ? cut.slice(0, 220).trim() + '…' : cut;
        }

        return raw;
    };

    React.useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            setTaskPageLinkCopied(false);
            setTaskPagesData(null);
            setTaskPageLogoMessage(null);
            setTaskPageCustomDomainMessage(null);
            setTaskPageDomainCheckMessage(null);
            try {
                const backendBaseUrl = API_URL.replace(/\/api\/?$/, '');

                if (selectedClientId) {
                    try {
                        const storedClient = await getClient(selectedClientId);
                        const client = storedClient?.client;
                        setClientRecord(client || null);
                        setCampaignStatus(normalizeCampaignStatus(client?.campaign_state?.status));
                        setLaunchPreview(client?.meta_launch?.preview || null);
                        setLaunchResult(client?.meta_launch?.result || null);
                        setSelectedCreativeIds(
                            Array.isArray(client?.media_plan?.selected_creative_ids)
                                ? client.media_plan.selected_creative_ids
                                : []
                        );
                        setLaunchForm((prev) => ({
                            ...prev,
                            adAccountId: String(client?.media_plan?.ad_account_id || client?.integrations?.meta_ads?.ad_account_id || ''),
                            pageId: String(client?.media_plan?.page_id || ''),
                            instagramActorId: String(client?.media_plan?.instagram_actor_id || ''),
                            landingUrl: String(client?.media_plan?.landing_url || ''),
                            dailyBudget: String(client?.media_plan?.daily_budget || client?.task_mapping?.orcamento_diario || ''),
                            launchStatus: String(client?.meta_launch?.preview?.payload?.campaign?.status || 'PAUSED')
                        }));
                        const penseFromStorage = client?.outputs?.pense;
                        const tvidFromStorage = client?.outputs?.tvid;
                        const chatbotFromStorage = client?.outputs?.chatbot;
                        const imagesFromStorage = client?.outputs?.images;
                        const taskPagesFromStorage =
                            client?.outputs?.task_pages ||
                            client?.outputs?.taskPages ||
                            client?.outputs?.landing_page ||
                            client?.outputs?.landingPage ||
                            null;
                        const logoFromClient = String(
                            client?.client_info?.logo_url ||
                            client?.client_info?.logoUrl ||
                            client?.client_info?.logo ||
                            ''
                        ).trim();
                        const customDomainFromClient = String(
                            client?.client_info?.custom_domain ||
                            client?.client_info?.customDomain ||
                            ''
                        ).trim();
                        setTaskPageLogoUrl(logoFromClient);
                        setTaskPageCustomDomain(customDomainFromClient);

                        if (penseFromStorage?.data?.parte_i_carta_magna) {
                            setPenseData({
                                pense: penseFromStorage,
                                cliente: {
                                    nome_empresa: client?.client_info?.name || selectedClientId,
                                    segmento: client?.client_info?.segment || ''
                                }
                            });
                        }

                        if (tvidFromStorage?.data?.parte_i_filosofia_visual) {
                            setTvidData({ tvid: tvidFromStorage });

                            const promptsIa = tvidFromStorage?.data?.parte_iv_criativos?.prompts_ia;
                            const cardsArray = extractCardsCopyFromPense(penseFromStorage);

                            if (promptsIa && promptsIa.length > 0) {
                                const realCampaigns = promptsIa.map((prompt: any, index: number) => {
                                    const copyData = cardsArray[index] || {};
                                    return {
                                        id: index + 1,
                                        title: prompt.card || `Card ${index + 1}`,
                                        stage: prompt.card?.includes('Dor') ? 'DOR' :
                                            prompt.card?.includes('Disruptivo') ? 'E.D.' :
                                                prompt.card?.includes('Obje') ? 'SOLUÇÃO' : 'CTA',
                                        image: prompt.imagem_url ? `${backendBaseUrl}${prompt.imagem_url}` :
                                            'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=800',
                                        copy: buildCardCopyText(copyData),
                                        status: prompt.status === 'generated' ? 'Ready' : 'Pending',
                                        hasRealImage: !!prompt.imagem_url
                                    };
                                });
                                setCampaigns(realCampaigns);
                            }
                        } else if (Array.isArray(imagesFromStorage) && imagesFromStorage.length > 0) {
                            const cardsArray = extractCardsCopyFromPense(penseFromStorage);
                            const realCampaigns = imagesFromStorage.map((prompt: any, index: number) => {
                                const copyData = cardsArray[index] || {};
                                return {
                                    id: index + 1,
                                    title: prompt.card || `Card ${index + 1}`,
                                    stage: prompt.card?.includes('Dor') ? 'DOR' :
                                        prompt.card?.includes('Disruptivo') ? 'E.D.' :
                                            prompt.card?.includes('Obje') ? 'SOLUÇÃO' : 'CTA',
                                    image: prompt.imagem_url ? `${backendBaseUrl}${prompt.imagem_url}` :
                                        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=800',
                                    copy: buildCardCopyText(copyData),
                                    status: prompt.status === 'generated' ? 'Ready' : 'Pending',
                                    hasRealImage: !!prompt.imagem_url
                                };
                            });
                            setCampaigns(realCampaigns);
                        }

                        if (chatbotFromStorage?.data) {
                            setChatbotData(chatbotFromStorage);
                        }

                        if (taskPagesFromStorage) {
                            setTaskPagesData(taskPagesFromStorage);
                        }

                        if (
                            penseFromStorage?.data?.parte_i_carta_magna ||
                            tvidFromStorage?.data?.parte_i_filosofia_visual ||
                            chatbotFromStorage?.data ||
                            taskPagesFromStorage
                        ) {
                            setLoading(false);
                            return;
                        }
                    } catch (error) {
                        console.log('⚠️ Falha ao carregar client storage, fallback para localStorage');
                        setTaskPageLogoUrl('');
                        setTaskPageCustomDomain('');
                    }
                }

                // 1. First try localStorage (fresh data from simbiose)
                // If selectedClientId exists, try fetching specific data first
                let key = 'taskdun_latest_pense';
                if (selectedClientId) {
                    key = `taskdun_pense_${selectedClientId}`;
                }

                const storedData = localStorage.getItem(key);

                if (storedData) {
                    console.log("🐺 Loading FRESH data from Wolf Pack (simbiose)!");
                    const parsed = JSON.parse(storedData);

                    // Extract P.E.N.S.E. from simbiose output (structure: result.frontend.pense or result.pense)
                    const penseFromSimbiose = parsed?.frontend?.pense || parsed?.outputs?.pense || parsed?.pense || parsed;
                    const tvidFromSimbiose = parsed?.frontend?.tvid || parsed?.outputs?.tvid || parsed?.tvid;
                    const taskPagesFromSimbiose =
                        parsed?.frontend?.task_pages ||
                        parsed?.frontend?.taskPages ||
                        parsed?.frontend?.landing_page ||
                        parsed?.frontend?.landingPage ||
                        parsed?.outputs?.task_pages ||
                        parsed?.outputs?.taskPages ||
                        parsed?.outputs?.landing_page ||
                        parsed?.outputs?.landingPage ||
                        parsed?.task_pages ||
                        parsed?.taskPages ||
                        parsed?.landing_page ||
                        parsed?.landingPage ||
                        null;
                    const clienteFromSimbiose = parsed?.cliente || penseFromSimbiose?.cliente || { nome_empresa: "Tech Solutions" };

                    console.log("🔍 P.E.N.S.E. keys:", Object.keys(penseFromSimbiose || {}));
                    console.log("🔍 TVID keys:", Object.keys(tvidFromSimbiose || {}));

                    // Set P.E.N.S.E. data
                    if (penseFromSimbiose?.data?.parte_i_carta_magna) {
                        setPenseData({
                            pense: penseFromSimbiose,
                            cliente: clienteFromSimbiose
                        });
                        console.log("✅ P.E.N.S.E. loaded from simbiose!");
                    } else {
                        console.log("⚠️ P.E.N.S.E. structure not found in simbiose, using mock");
                        setPenseData(mockPenseData);
                    }

                    // Set TVID data
                    if (tvidFromSimbiose?.data?.parte_i_filosofia_visual) {
                        setTvidData({ tvid: tvidFromSimbiose });
                        console.log("✅ TVID loaded from simbiose!");

                        // Extract cards/campaigns from TVID (parte_iv_criativos.prompts_ia)
                        const promptsIa = tvidFromSimbiose?.data?.parte_iv_criativos?.prompts_ia;
                        const cardsArray = extractCardsCopyFromPense(penseFromSimbiose);

                        if (promptsIa && promptsIa.length > 0) {
                            const realCampaigns = promptsIa.map((prompt: any, index: number) => {
                                const copyData = cardsArray[index] || {};
                                return {
                                    id: index + 1,
                                    title: prompt.card || `Card ${index + 1}`,
                                    stage: prompt.card?.includes('Dor') ? 'DOR' :
                                        prompt.card?.includes('Disruptivo') ? 'E.D.' :
                                            prompt.card?.includes('Obje') ? 'SOLUÇÃO' : 'CTA',
                                    // Fix Image URL for Localhost
                                    image: prompt.imagem_url ? `${backendBaseUrl}${prompt.imagem_url}` :
                                        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=800',
                                    // Show DUNNER's Copy from P.E.N.S.E.
                                    copy: buildCardCopyText(copyData),
                                    status: prompt.status === 'generated' ? 'Ready' : 'Pending',
                                    hasRealImage: !!prompt.imagem_url
                                };
                            });
                            setCampaigns(realCampaigns);
                            console.log(`🎨 ${realCampaigns.filter((c: any) => c.hasRealImage).length}/${realCampaigns.length} cards with real images!`);
                            console.log(`📝 Cards Copy Loaded: ${cardsArray.length} entries from P.E.N.S.E.`);
                        }

                        // Extract Chatbot data (Azure Assistant | Typebot)
                        const chatbotFromSimbiose = parsed?.frontend?.chatbot || parsed?.chatbot || parsed?.outputs?.chatbot;
                        if (chatbotFromSimbiose?.data) {
                            setChatbotData(chatbotFromSimbiose);
                            const provider = String(chatbotFromSimbiose?.data?.provider || (chatbotFromSimbiose?.metadata?.typebot ? 'typebot' : 'azure') || '').toLowerCase();
                            console.log(`🤖 Chatbot loaded (provider: ${provider}): ${chatbotFromSimbiose?.data?.bot_name || chatbotFromSimbiose?.data?.chatbot_config?.nome || 'Bot'}`);
                            if (provider === 'typebot') {
                                console.log(`   🧩 Typebot publicId: ${chatbotFromSimbiose?.metadata?.typebot?.publicId || 'N/A'}`);
                            } else {
                                console.log(`   📍 Assistant ID: ${chatbotFromSimbiose?.metadata?.azure_deployment?.assistant_id || 'N/A'}`);
                            }
                        }
                    } else {
                        console.log("⚠️ TVID structure not found in simbiose, using mock");
                        setTvidData(mockTvidData);
                    }

                    if (taskPagesFromSimbiose) {
                        setTaskPagesData(taskPagesFromSimbiose);
                        console.log("🌐 Task Pages loaded from simbiose!");
                    }

                } else {
                    // 2. Fallback to static files (demo mode)
                    console.log("📂 No simbiose data, loading from static files...");
                    const penseResponse = await fetchPense('PENSE-USER.json');
                    const tvidResponse = await fetchTvid('TVID-USER.json');

                    const penseData = penseResponse?.data;
                    const tvidData = tvidResponse?.data;

                    if (penseData?.pense?.data?.parte_i_carta_magna?.manifesto_marca) {
                        setPenseData({
                            pense: penseData.pense || penseData,
                            cliente: penseData.cliente || { nome_empresa: "Tech Solutions" }
                        });
                    } else {
                        setPenseData(mockPenseData);
                    }

                    if (tvidData?.tvid?.data?.parte_i_filosofia_visual?.conceito_central) {
                        setTvidData({ tvid: tvidData.tvid || tvidData });
                    } else {
                        setTvidData(mockTvidData);
                    }
                    setTaskPageLogoUrl('');
                    setTaskPageCustomDomain('');
                }

            } catch (error) {
                console.log("🔄 Error loading data, using built-in mock data");
                setPenseData(mockPenseData);
                setTvidData(mockTvidData);
                setTaskPagesData(null);
                setTaskPageLogoUrl('');
                setTaskPageCustomDomain('');
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [selectedClientId]);

    const handleOpenDev = (moduleName: string) => {
        setDevModuleName(moduleName);
        setIsDevModalOpen(true);
    }

    // Recarrega chatbot do localStorage antes de abrir o modal
    const handleOpenBotModal = () => {
        const storedData = localStorage.getItem('taskdun_latest_pense');
        if (storedData) {
            const parsed = JSON.parse(storedData);
            const chatbotFromStorage = parsed?.frontend?.chatbot || parsed?.chatbot || parsed?.outputs?.chatbot;
            if (chatbotFromStorage?.data) {
                setChatbotData(chatbotFromStorage);
                console.log(`🤖 Chatbot reloaded: ${chatbotFromStorage?.data?.chatbot_config?.nome || 'Assistant'}`);
            }
        }
        setIsBotModalOpen(true);
    }

    const handleCopy = (text: string, id: number) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    }

    const toSafeFileName = (value: string) =>
        String(value || 'arquivo')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9-_]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .toLowerCase();

    const handleDownloadCreative = async (campaign: any) => {
        if (!campaign?.image) return;
        setDownloadingCardId(campaign.id);
        try {
            const response = await fetch(campaign.image);
            if (!response.ok) throw new Error('Falha ao baixar imagem');
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `${toSafeFileName(campaign.title || `card-${campaign.id}`)}.png`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(url);
        } catch (_error) {
            window.open(campaign.image, '_blank', 'noopener');
        } finally {
            setDownloadingCardId(null);
        }
    };

    const waitForUiRender = async () => {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        await new Promise((resolve) => setTimeout(resolve, 140));
    };

    const captureFrameDocument = async (
        element: HTMLElement,
        html2canvasLib: any,
        options?: { widthPx?: number; backgroundColor?: string; scale?: number; relaxLayout?: boolean }
    ) => {
        let wrapper: HTMLDivElement | null = null;
        try {
            const targetWidth = options?.widthPx || Math.max(element.scrollWidth, element.clientWidth, 1600);
            const backgroundColor = options?.backgroundColor || '#0b0e14';
            const captureScale = options?.scale || 3;
            const relaxLayout = !!options?.relaxLayout;

            wrapper = document.createElement('div');
            wrapper.style.position = 'fixed';
            wrapper.style.left = '-10000px';
            wrapper.style.top = '0';
            wrapper.style.background = backgroundColor;
            wrapper.style.pointerEvents = 'none';
            wrapper.style.zIndex = '-1';
            wrapper.style.padding = '0';
            wrapper.style.width = `${targetWidth}px`;

            const clone = element.cloneNode(true) as HTMLElement;
            clone.style.width = `${targetWidth}px`;
            clone.style.height = 'auto';
            clone.style.minHeight = '0';
            clone.style.maxHeight = 'none';
            clone.style.overflow = 'visible';
            clone.style.border = 'none';
            clone.style.boxShadow = 'none';
            clone.style.margin = '0';
            clone.style.padding = '0';
            clone.style.background = backgroundColor;

            clone.querySelectorAll<HTMLElement>('[data-export-exclude="true"]').forEach((node) => node.remove());
            clone.querySelectorAll<HTMLElement>('*').forEach((node) => {
                const className = typeof node.className === 'string' ? node.className : '';
                if (className.includes('overflow-y-auto') || className.includes('overflow-auto')) {
                    node.style.overflow = 'visible';
                    node.style.maxHeight = 'none';
                    node.style.height = 'auto';
                }
                if (className.includes('h-full')) {
                    node.style.height = 'auto';
                }
                if (className.includes('flex-1')) {
                    node.style.flex = '0 0 auto';
                }
                if (relaxLayout && className.includes('max-w-')) {
                    node.style.maxWidth = 'none';
                    node.style.width = '100%';
                }
                if (relaxLayout && className.includes('mx-auto')) {
                    node.style.marginLeft = '0';
                    node.style.marginRight = '0';
                }
                if (relaxLayout && className.includes('justify-center')) {
                    node.style.justifyContent = 'flex-start';
                }
                if (className.includes('fixed') || className.includes('sticky')) {
                    // Evita overlays visuais e artefatos de captura.
                    node.style.position = 'relative';
                }
                if (relaxLayout && className.includes('lg:grid-cols-2')) {
                    node.style.gridTemplateColumns = '1fr';
                }
            });

            // Mantem o layout do Social Ads consistente no PDF (4 colunas), independente do zoom do navegador.
            if (clone.getAttribute('data-export-tvid-section') === 'ads') {
                const adsGrid = clone.querySelector<HTMLElement>('[data-export-ads-grid="true"]');
                if (adsGrid) {
                    adsGrid.style.display = 'grid';
                    adsGrid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
                    adsGrid.style.gap = '16px';
                }
                clone.querySelectorAll<HTMLElement>('[data-export-ads-copy-title="true"]').forEach((node) => {
                    node.style.fontSize = '2rem';
                    node.style.lineHeight = '1';
                });
                clone.querySelectorAll<HTMLElement>('[data-export-ads-copy-box="true"]').forEach((node) => {
                    node.style.minHeight = '220px';
                });
                clone.querySelectorAll<HTMLElement>('[data-export-ads-copy-body="true"]').forEach((node) => {
                    node.style.height = '150px';
                    node.style.overflow = 'hidden';
                });
            }

            wrapper.appendChild(clone);
            document.body.appendChild(wrapper);
            await waitForUiRender();

            return await html2canvasLib(clone, {
                scale: captureScale,
                useCORS: true,
                backgroundColor,
                logging: false
            });
        } finally {
            if (wrapper && wrapper.parentNode) {
                wrapper.parentNode.removeChild(wrapper);
            }
        }
    };

    const appendCanvasToPdf = (
        pdf: any,
        sourceCanvas: HTMLCanvasElement,
        opts?: { addPageBefore?: boolean; marginMm?: number; backgroundColor?: string; imageType?: 'PNG' | 'JPEG'; imageQuality?: number }
    ) => {
        const marginMm = opts?.marginMm ?? 0;
        const backgroundColor = opts?.backgroundColor ?? '#0b0e14';
        const imageType = opts?.imageType ?? 'PNG';
        const imageQuality = typeof opts?.imageQuality === 'number' ? opts.imageQuality : 0.92;
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const printableWidth = pageWidth - marginMm * 2;
        const printableHeight = pageHeight - marginMm * 2;

        const hex = backgroundColor.replace('#', '');
        const expandedHex = hex.length === 3
            ? `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`
            : hex;
        const red = parseInt(expandedHex.slice(0, 2), 16) || 0;
        const green = parseInt(expandedHex.slice(2, 4), 16) || 0;
        const blue = parseInt(expandedHex.slice(4, 6), 16) || 0;
        const paintPageBackground = () => {
            pdf.setFillColor(red, green, blue);
            pdf.rect(0, 0, pageWidth, pageHeight, 'F');
        };

        if (opts?.addPageBefore) {
            pdf.addPage();
        }
        paintPageBackground();

        const pxPerMm = sourceCanvas.width / printableWidth;
        const pageSliceHeightPx = Math.floor(printableHeight * pxPerMm);
        if (pageSliceHeightPx <= 0) return;

        let offsetY = 0;
        let firstSlice = true;

        while (offsetY < sourceCanvas.height) {
            if (!firstSlice) {
                pdf.addPage();
                paintPageBackground();
            }

            const sliceHeightPx = Math.min(pageSliceHeightPx, sourceCanvas.height - offsetY);
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = sourceCanvas.width;
            sliceCanvas.height = sliceHeightPx;

            const ctx = sliceCanvas.getContext('2d');
            if (!ctx) break;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            ctx.drawImage(
                sourceCanvas,
                0,
                offsetY,
                sourceCanvas.width,
                sliceHeightPx,
                0,
                0,
                sourceCanvas.width,
                sliceHeightPx
            );

            const imageData = imageType === 'JPEG'
                ? sliceCanvas.toDataURL('image/jpeg', imageQuality)
                : sliceCanvas.toDataURL('image/png');
            const renderedHeightMm = sliceHeightPx / pxPerMm;
            pdf.addImage(imageData, imageType, marginMm, marginMm, printableWidth, renderedHeightMm, undefined, 'FAST');

            offsetY += sliceHeightPx;
            firstSlice = false;
        }
    };

    const captureSectionWithStrategies = async (
        element: HTMLElement,
        html2canvasLib: any,
        strategies: Array<{ widthPx: number; scale: number; relaxLayout?: boolean }>
    ) => {
        let lastError: unknown = null;
        for (const strategy of strategies) {
            try {
                return await captureFrameDocument(element, html2canvasLib, {
                    widthPx: strategy.widthPx,
                    scale: strategy.scale,
                    backgroundColor: '#0b0e14',
                    relaxLayout: strategy.relaxLayout
                });
            } catch (error) {
                lastError = error;
                console.warn('Fallback de captura acionado:', strategy, error);
            }
        }

        throw lastError || new Error('Falha ao capturar seção para PDF');
    };

    const composeTvidOnePageCanvas = (sections: Array<{ tab: VisualTab; canvas: HTMLCanvasElement }>) => {
        const orderedTabs: VisualTab[] = ['concept', 'system', 'ads'];
        const labels: Record<VisualTab, string> = {
            concept: 'CONCEITO',
            system: 'SISTEMA VISUAL',
            ads: 'SOCIAL ADS'
        };
        const orderedSections = orderedTabs
            .map((tab) => sections.find((section) => section.tab === tab))
            .filter((section): section is { tab: VisualTab; canvas: HTMLCanvasElement } => !!section);

        const pageWidthPx = 1600;
        const pageHeightPx = 2263; // A4 portrait ratio
        const margin = 44;
        const blockGap = 22;
        const headerHeight = 120;
        const footerHeight = 32;

        const canvas = document.createElement('canvas');
        canvas.width = pageWidthPx;
        canvas.height = pageHeightPx;
        const ctx = canvas.getContext('2d');
        if (!ctx) return canvas;

        ctx.fillStyle = '#0b0e14';
        ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(margin, margin, pageWidthPx - margin * 2, headerHeight);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 46px Arial, sans-serif';
        ctx.fillText('TASK VISUAL ID', margin + 28, margin + 56);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '400 22px Arial, sans-serif';
        ctx.fillText('Branding estratégico consolidado', margin + 28, margin + 92);

        const contentY = margin + headerHeight + 24;
        const contentHeight = pageHeightPx - contentY - margin - footerHeight;
        const defaultRatios: Record<VisualTab, number> = {
            concept: 0.20,
            system: 0.32,
            ads: 0.48
        };

        const activeRatioSum = orderedSections.reduce((acc, section) => acc + defaultRatios[section.tab], 0) || 1;
        const normalized = orderedSections.map((section) => ({
            ...section,
            ratio: defaultRatios[section.tab] / activeRatioSum
        }));

        let currentY = contentY;
        for (let index = 0; index < normalized.length; index += 1) {
            const section = normalized[index];
            const isLast = index === normalized.length - 1;
            const blockHeight = isLast
                ? contentY + contentHeight - currentY
                : Math.floor(contentHeight * section.ratio) - blockGap;
            const blockX = margin;
            const blockY = currentY;
            const blockWidth = pageWidthPx - margin * 2;

            ctx.fillStyle = '#111827';
            ctx.fillRect(blockX, blockY, blockWidth, blockHeight);
            ctx.strokeStyle = '#1f2937';
            ctx.lineWidth = 2;
            ctx.strokeRect(blockX, blockY, blockWidth, blockHeight);

            ctx.fillStyle = '#f97316';
            ctx.font = '700 22px Arial, sans-serif';
            ctx.fillText(labels[section.tab], blockX + 18, blockY + 32);

            const imageX = blockX + 12;
            const imageY = blockY + 44;
            const imageW = blockWidth - 24;
            const imageH = blockHeight - 56;
            const source = section.canvas;
            const scale = Math.min(imageW / source.width, imageH / source.height);
            const drawW = Math.max(1, Math.floor(source.width * scale));
            const drawH = Math.max(1, Math.floor(source.height * scale));
            const drawX = imageX + Math.floor((imageW - drawW) / 2);
            const drawY = imageY + Math.floor((imageH - drawH) / 2);

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(source, drawX, drawY, drawW, drawH);

            currentY += blockHeight + blockGap;
        }

        ctx.fillStyle = '#64748b';
        ctx.font = '700 18px Arial, sans-serif';
        ctx.fillText('Powered by Taskdun Deep Tech', margin, pageHeightPx - margin + 8);

        return canvas;
    };

    const exportActiveViewToPdf = async () => {
        setIsExportingPdf(true);
        const previousVisualTab = visualTab;

        try {
            const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
                import('html2canvas'),
                import('jspdf')
            ]);

            if (activeTab === 'pense') {
                const target = penseExportRef.current;
                if (!target) return;

                const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: false });
                const contentOnlyTarget =
                    (target.querySelector('[data-export-pense-content="true"]') as HTMLElement | null) || target;
                const canvas = await captureFrameDocument(contentOnlyTarget, html2canvas, {
                    widthPx: 2200,
                    backgroundColor: '#0b0e14',
                    scale: 3,
                    relaxLayout: true
                });
                appendCanvasToPdf(pdf, canvas, { marginMm: 0, backgroundColor: '#0b0e14' });
                pdf.save('taskdun-pense.pdf');
                return;
            }

            if (activeTab === 'visual_id') {
                const tabs: VisualTab[] = ['concept', 'system', 'ads'];
                const failedSections: VisualTab[] = [];
                const capturedSections: Array<{ tab: VisualTab; canvas: HTMLCanvasElement }> = [];

                for (const tab of tabs) {
                    setVisualTab(tab);
                    await waitForUiRender();
                    const target = visualExportRef.current;
                    if (!target) continue;

                    try {
                        const section =
                            (target.querySelector(`[data-export-tvid-section="${tab}"]`) as HTMLElement | null) || target;

                        const strategies =
                            tab === 'ads'
                                ? [
                                    { widthPx: 1800, scale: 2.1, relaxLayout: false },
                                    { widthPx: 1500, scale: 1.8, relaxLayout: false },
                                    { widthPx: 1300, scale: 1.6, relaxLayout: false }
                                ]
                                : [
                                    { widthPx: 1700, scale: 2.1, relaxLayout: false },
                                    { widthPx: 1400, scale: 1.8, relaxLayout: false }
                                ];

                        const canvas = await captureSectionWithStrategies(section, html2canvas, strategies);
                        capturedSections.push({ tab, canvas });
                    } catch (sectionError) {
                        console.error(`Falha ao exportar seção ${tab} do TVID:`, sectionError);
                        failedSections.push(tab);
                    }
                }

                if (capturedSections.length > 0) {
                    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
                    const onePageCanvas = composeTvidOnePageCanvas(capturedSections);
                    const pageWidth = pdf.internal.pageSize.getWidth();
                    const pageHeight = pdf.internal.pageSize.getHeight();
                    const imageData = onePageCanvas.toDataURL('image/jpeg', 0.9);
                    pdf.addImage(imageData, 'JPEG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
                    pdf.save('taskdun-task-visual-id.pdf');
                    if (failedSections.length > 0) {
                        alert(
                            `PDF gerado parcialmente. Seções não exportadas: ${failedSections.join(', ')}.`
                        );
                    }
                } else {
                    throw new Error('Não foi possível capturar nenhuma seção do Task Visual ID.');
                }
                return;
            }
        } catch (error) {
            console.error('Erro ao exportar PDF:', error);
            alert('Não foi possível gerar o PDF agora. Tente novamente em instantes.');
        } finally {
            setVisualTab(previousVisualTab);
            setIsExportingPdf(false);
        }
    };

    // --- NATIVE CHATBOT EFFECTS & HANDLERS ---

    // Initialize chat when modal opens
    React.useEffect(() => {
        if (isBotModalOpen && chatbotData?.data?.fluxo_conversacao?.abertura) {
            const role = String(user?.role || '').toLowerCase();
            const rawOpening = chatbotData.data.fluxo_conversacao.abertura;
            const opening = role === 'admin'
                ? String(rawOpening || '').trim() // Arquiteto pode ver o texto completo (debug)
                : sanitizeOpeningForTaskdunner(String(rawOpening || ''));

            setChatHistory([{ sender: 'bot', text: opening }]);
            // Persistir thread por assistantId evita "reiniciar" e repetir perguntas.
            const assistantId = chatbotData?.metadata?.azure_deployment?.assistant_id || '';
            const persistedThreadId = assistantId ? localStorage.getItem(`taskdun_thread_${assistantId}`) : null;
            setChatThreadId(persistedThreadId || chatbotData?.metadata?.azure_deployment?.thread_id || '');
            setChatQuestionIndex(0);
        }
    }, [isBotModalOpen, chatbotData, user?.role]);

    // Carrega configurações atuais do Typebot (avatar/theme) ao abrir modal.
    React.useEffect(() => {
        const loadTypebotTheme = async () => {
            if (!isBotModalOpen || !isTypebot || !typebotId) return;

            setTypebotThemeLoading(true);
            setTypebotThemeMessage(null);
            try {
                const resp = await getTypebotThemeConfig(typebotId, typebotClientId);
                setTypebotAvatarUrl(toAbsoluteAssetUrl(String(resp?.avatar?.url || '').trim()));
                const fallbackName =
                    String(chatbotData?.data?.bot_name || chatbotData?.data?.chatbot_config?.nome || 'Taskbot').trim();
                setTypebotAvatarName(String(resp?.avatar?.name || fallbackName).trim());
            } catch (error: any) {
                console.error('Falha ao carregar tema/avatar do Taskbot:', error);
                setTypebotThemeMessage({
                    type: 'error',
                    text: 'Não foi possível carregar avatar atual do Taskbot.'
                });
            } finally {
                setTypebotThemeLoading(false);
            }
        };

        loadTypebotTheme();
    }, [isBotModalOpen, isTypebot, typebotId, typebotClientId]);

    // Handle install tab API key generation simulation
    React.useEffect(() => {
        if (botTab === 'install' && !keyGenerated) {
            setIsGeneratingKey(true);
            setTimeout(() => {
                setIsGeneratingKey(false);
                setKeyGenerated(true);
            }, 2500);
        }
    }, [botTab, keyGenerated]);

    // Auto-scroll chat
    React.useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory, isTyping]);

    const handleSendChatMessage = async () => {
        if (!chatInput.trim()) return;
        if (isTyping) return;

        const userMsg = chatInput.trim();
        setChatHistory(prev => [...prev, { sender: 'user', text: userMsg }]);
        setChatInput('');
        setIsTyping(true);

        try {
            const assistantId = chatbotData?.metadata?.azure_deployment?.assistant_id;
            if (assistantId) {
                const response = await fetch(`${API_URL}/chat/message`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        assistantId,
                        threadId: chatThreadId || undefined,
                        message: userMsg
                    })
                });

                const data = await response.json();
                if (data?.success) {
                    // Sempre aceitar o threadId retornado (garante continuidade).
                    if (data.threadId) {
                        setChatThreadId(data.threadId);
                        localStorage.setItem(`taskdun_thread_${assistantId}`, data.threadId);
                    }
                    setChatHistory(prev => [...prev, { sender: 'bot', text: data.response }]);
                    return;
                }

                setChatHistory(prev => [...prev, { sender: 'bot', text: `[Sistema]: ${data?.error || 'Erro ao conversar com o assistant.'}` }]);
                return;
            }

            // Fallback: se não houver assistant provisionado, usar as perguntas do fluxo (sem mostrar o "tipo")
            const spinQuestions = chatbotData?.data?.fluxo_conversacao?.perguntas_spin || [];
            const capturaContato = chatbotData?.data?.fluxo_conversacao?.captura_contato ||
                'Perfeito! Qual o melhor WhatsApp ou e-mail para falarmos com você?';
            const fechamento = chatbotData?.data?.fluxo_conversacao?.fechamento ||
                'Obrigado! Um especialista entrará em contato em breve.';

            let botResponse: string;
            if (chatQuestionIndex < spinQuestions.length) {
                const spinQ = spinQuestions[chatQuestionIndex];
                botResponse = spinQ?.pergunta || 'Interessante! Me conte mais...';
                setChatQuestionIndex(prev => prev + 1);
            } else if (chatQuestionIndex === spinQuestions.length) {
                botResponse = capturaContato;
                setChatQuestionIndex(prev => prev + 1);
            } else {
                botResponse = fechamento;
            }

            setChatHistory(prev => [...prev, { sender: 'bot', text: botResponse }]);
        } catch (error) {
            console.error(error);
            setChatHistory(prev => [...prev, { sender: 'bot', text: '[Sistema]: Falha na conexão com a API.' }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleAvatarChange = () => {
        const nextAvatar = botAvatar.includes('1535713875002')
            ? 'https://images.unsplash.com/photo-1633332755192-727a05c4013d?q=80&w=2680&auto=format&fit=crop'
            : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=2680&auto=format&fit=crop';
        setBotAvatar(nextAvatar);
    };

    const handleSaveTypebotAvatar = async () => {
        if (!typebotId) {
            setTypebotThemeMessage({ type: 'error', text: 'Taskbot ID não encontrado para este cliente.' });
            return;
        }

        const avatarUrl = String(typebotAvatarUrl || '').trim();
        const avatarName = String(typebotAvatarName || '').trim() || getBotName();

        if (!avatarUrl) {
            setTypebotThemeMessage({ type: 'error', text: 'Informe a URL do avatar.' });
            return;
        }

        setTypebotThemeSaving(true);
        setTypebotThemeMessage(null);

        try {
            await updateTypebotThemeConfig(
                typebotId,
                {
                    avatar: {
                        enabled: true,
                        url: avatarUrl,
                        name: avatarName
                    }
                },
                typebotClientId
            );

            setTypebotThemeMessage({
                type: 'success',
                text: 'Avatar atualizado com sucesso no Taskbot.'
            });
        } catch (error: any) {
            console.error('Falha ao salvar avatar do Taskbot:', error);
            const message = String(error?.message || 'Erro ao atualizar avatar do Taskbot.');
            setTypebotThemeMessage({
                type: 'error',
                text: message
            });
        } finally {
            setTypebotThemeSaving(false);
        }
    };

    const toAbsoluteAssetUrl = (rawUrl: string) => {
        const value = String(rawUrl || '').trim();
        if (!value) return '';
        if (/^https?:\/\//i.test(value)) return value;
        if (value.startsWith('/')) {
            return `${API_URL.replace(/\/api\/?$/, '')}${value}`;
        }
        if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(value)) {
            return `https://${value}`;
        }
        return value;
    };

    const normalizeCustomDomainInput = (rawValue: string) => {
        let value = String(rawValue || '').trim().toLowerCase();
        if (!value) return '';

        value = value
            .replace(/^https?:\/\//i, '')
            .replace(/^\/+|\/+$/g, '');

        const slashIndex = value.indexOf('/');
        if (slashIndex >= 0) value = value.slice(0, slashIndex);
        const queryIndex = value.indexOf('?');
        if (queryIndex >= 0) value = value.slice(0, queryIndex);
        const hashIndex = value.indexOf('#');
        if (hashIndex >= 0) value = value.slice(0, hashIndex);
        value = value.replace(/^\*\./, '').replace(/\.$/, '');

        if (!value) return '';
        const isValid = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(value);
        if (!isValid) {
            throw new Error('Domínio inválido. Exemplo: lp.cliente.com');
        }

        return value;
    };

    const taskPagesResolved = resolveTaskPagesOutput(taskPagesData, toAbsoluteAssetUrl);

    React.useEffect(() => {
        if (campaigns.length === 0) {
            setSelectedCreativeIds([]);
            return;
        }

        setSelectedCreativeIds((current) => {
            const validCurrent = current.filter((id) => campaigns.some((campaign) => campaign.id === id));
            if (validCurrent.length > 0) return validCurrent.slice(0, 4);
            return campaigns.slice(0, 4).map((campaign) => campaign.id);
        });
    }, [campaigns]);

    const refreshMetaState = React.useCallback(async () => {
        if (!selectedClientId) {
            setMetaConnection(null);
            setMetaAdAccounts([]);
            return;
        }

        try {
            const connectionResp = await getMetaConnection(selectedClientId);
            setMetaConnection(connectionResp?.connection || null);

            const adAccountFromConnection = String(connectionResp?.connection?.ad_account_id || '').trim();
            if (adAccountFromConnection) {
                setLaunchForm((prev) => ({
                    ...prev,
                    adAccountId: prev.adAccountId || adAccountFromConnection
                }));
            }

            if (connectionResp?.connection?.status === 'connected') {
                setIsLoadingMetaAccounts(true);
                const adAccountsResp = await listMetaAdAccounts(selectedClientId, 50);
                setMetaAdAccounts(Array.isArray(adAccountsResp?.data) ? adAccountsResp.data : []);
            } else {
                setMetaAdAccounts([]);
            }
        } catch (error) {
            console.error('Falha ao carregar conexão Meta:', error);
            setMetaConnection(null);
            setMetaAdAccounts([]);
        } finally {
            setIsLoadingMetaAccounts(false);
        }
    }, [selectedClientId]);

    React.useEffect(() => {
        void refreshMetaState();
    }, [refreshMetaState]);

    const selectedCampaignCards = campaigns.filter((campaign) => selectedCreativeIds.includes(campaign.id));
    const resolvedLandingUrl = String(launchForm.landingUrl || taskPagesResolved?.publicUrl || taskPagesResolved?.previewUrl || '').trim();
    const isMetaConnected = String(metaConnection?.status || '').toLowerCase() === 'connected';
    const analyticsChecklist = [
        {
            label: 'P.E.N.S.E. disponível',
            ready: Boolean(penseData?.pense?.data?.parte_i_carta_magna || penseData?.cliente?.nome_empresa)
        },
        {
            label: 'Task Visual ID disponível',
            ready: Boolean(tvidData?.tvid?.data?.parte_i_filosofia_visual)
        },
        {
            label: 'Landing page pronta',
            ready: Boolean(taskPagesResolved?.publicUrl || taskPagesResolved?.previewUrl)
        },
        {
            label: 'Taskbot pronto',
            ready: Boolean(chatbotData?.data)
        },
        {
            label: 'Criativos selecionados',
            ready: selectedCampaignCards.length > 0
        },
        {
            label: 'Objetivo de campanha definido',
            ready: Boolean(clientRecord?.task_mapping?.objetivo_campanha)
        },
        {
            label: 'Orçamento diário informado',
            ready: Boolean(String(launchForm.dailyBudget || clientRecord?.task_mapping?.orcamento_diario || '').trim())
        },
        {
            label: 'Integração Meta conectada',
            ready: isMetaConnected
        },
        {
            label: 'Facebook Page ID preenchido',
            ready: Boolean(String(launchForm.pageId || clientRecord?.media_plan?.page_id || '').trim())
        },
        {
            label: 'Instagram Actor ID preenchido',
            ready: Boolean(String(launchForm.instagramActorId || clientRecord?.media_plan?.instagram_actor_id || '').trim())
        }
    ];
    const readinessScore = Math.round((analyticsChecklist.filter((item) => item.ready).length / analyticsChecklist.length) * 100);
    const readinessAlerts = analyticsChecklist.filter((item) => !item.ready).map((item) => item.label);

    const persistCampaignStateLocally = (nextClient: any) => {
        setClientRecord(nextClient);
        setCampaignStatus(normalizeCampaignStatus(nextClient?.campaign_state?.status));
        if (Array.isArray(nextClient?.media_plan?.selected_creative_ids)) {
            setSelectedCreativeIds(nextClient.media_plan.selected_creative_ids);
        }
        if (nextClient?.meta_launch?.preview) {
            setLaunchPreview(nextClient.meta_launch.preview);
        }
        if (nextClient?.meta_launch?.result) {
            setLaunchResult(nextClient.meta_launch.result);
        }
    };

    const handleToggleCreativeSelection = (creativeId: number) => {
        setSelectedCreativeIds((current) => {
            if (current.includes(creativeId)) {
                return current.filter((id) => id !== creativeId);
            }
            if (current.length >= 4) {
                alert('Você pode selecionar no máximo 4 criativos para o launch.');
                return current;
            }
            return [...current, creativeId];
        });
    };

    const handleApproveCampaign = async () => {
        if (!selectedClientId) return;
        setIsApprovingCampaign(true);
        setLaunchError(null);
        setLaunchSuccessMessage(null);

        try {
            const approvedAt = new Date().toISOString();
            const result = await updateClient(selectedClientId, {
                campaign_state: {
                    status: 'aprovada',
                    approved_at: approvedAt
                },
                media_plan: {
                    channel: 'meta',
                    selected_creative_ids: selectedCreativeIds,
                    landing_url: resolvedLandingUrl || null,
                    daily_budget: launchForm.dailyBudget || clientRecord?.task_mapping?.orcamento_diario || null,
                    page_id: launchForm.pageId || clientRecord?.media_plan?.page_id || null,
                    instagram_actor_id: launchForm.instagramActorId || clientRecord?.media_plan?.instagram_actor_id || null
                }
            });

            if (result?.success) {
                setCampaignStatus('aprovada');
                setClientRecord((prev: any) => ({
                    ...(prev || {}),
                    campaign_state: {
                        ...(prev?.campaign_state || {}),
                        status: 'aprovada',
                        approved_at: approvedAt
                    },
                    media_plan: {
                        ...(prev?.media_plan || {}),
                        channel: 'meta',
                        selected_creative_ids: selectedCreativeIds,
                        landing_url: resolvedLandingUrl || null,
                        daily_budget: launchForm.dailyBudget || prev?.task_mapping?.orcamento_diario || null,
                        page_id: launchForm.pageId || prev?.media_plan?.page_id || null,
                        instagram_actor_id: launchForm.instagramActorId || prev?.media_plan?.instagram_actor_id || null
                    }
                }));
                setLaunchSuccessMessage('Campanha aprovada. O launch na Meta já pode ser preparado.');
            }
        } catch (error: any) {
            console.error('Falha ao aprovar campanha:', error);
            setLaunchError(String(error?.message || 'Erro ao aprovar a campanha.'));
        } finally {
            setIsApprovingCampaign(false);
        }
    };

    const handleConnectMeta = async () => {
        if (!selectedClientId) return;
        const accessToken = String(launchForm.accessToken || '').trim();
        const adAccountId = String(launchForm.adAccountId || '').trim();

        if (!accessToken) {
            setLaunchError('Informe um access token da Meta para conectar a conta.');
            return;
        }

        setIsConnectingMeta(true);
        setLaunchError(null);
        try {
            await connectMetaClient(selectedClientId, {
                accessToken,
                adAccountId: adAccountId || undefined
            });
            setLaunchForm((prev) => ({ ...prev, accessToken: '' }));
            await refreshMetaState();
            setLaunchSuccessMessage('Conexão com a Meta realizada com sucesso.');
        } catch (error: any) {
            console.error('Falha ao conectar Meta:', error);
            setLaunchError(String(error?.message || 'Erro ao conectar a conta Meta.'));
        } finally {
            setIsConnectingMeta(false);
        }
    };

    const buildLaunchPayload = () => ({
        adAccountId: String(launchForm.adAccountId || metaConnection?.ad_account_id || '').trim() || undefined,
        pageId: String(launchForm.pageId || '').trim() || undefined,
        instagramActorId: String(launchForm.instagramActorId || '').trim() || undefined,
        landingUrl: resolvedLandingUrl || undefined,
        dailyBudgetOverride: String(launchForm.dailyBudget || '').trim() || undefined,
        selectedCreativeIds,
        launchStatus: launchForm.launchStatus
    });

    const handleGenerateLaunchPreview = async () => {
        if (!selectedClientId) return;
        setIsPreviewingLaunch(true);
        setLaunchError(null);
        setLaunchSuccessMessage(null);

        try {
            const preview = await previewMetaLaunch(selectedClientId, buildLaunchPayload());
            setLaunchPreview(preview);
            setClientRecord((prev: any) => ({
                ...(prev || {}),
                meta_launch: {
                    ...(prev?.meta_launch || {}),
                    preview
                },
                media_plan: {
                    ...(prev?.media_plan || {}),
                    channel: 'meta',
                    selected_creative_ids: selectedCreativeIds,
                    landing_url: preview?.meta?.landingUrl || resolvedLandingUrl || null,
                    daily_budget: launchForm.dailyBudget || prev?.task_mapping?.orcamento_diario || null,
                    page_id: launchForm.pageId || null,
                    instagram_actor_id: launchForm.instagramActorId || null
                }
            }));
        } catch (error: any) {
            console.error('Falha ao gerar preview do launch:', error);
            setLaunchError(String(error?.message || 'Erro ao gerar preview do launch.'));
        } finally {
            setIsPreviewingLaunch(false);
        }
    };

    const handleLaunchCampaignNow = async () => {
        if (!selectedClientId) return;
        setIsLaunchingCampaign(true);
        setLaunchError(null);
        setLaunchSuccessMessage(null);

        try {
            const result = await launchMetaCampaign(selectedClientId, buildLaunchPayload());
            setLaunchResult(result);
            setCampaignStatus('lancada');
            setIsLaunchModalOpen(false);
            setLaunchSuccessMessage('Campanha lançada na Meta com sucesso.');

            const refreshedClient = await getClient(selectedClientId);
            persistCampaignStateLocally(refreshedClient?.client);
            await refreshMetaState();
        } catch (error: any) {
            console.error('Falha ao lançar campanha:', error);
            setLaunchError(String(error?.message || 'Erro ao lançar campanha na Meta.'));
        } finally {
            setIsLaunchingCampaign(false);
        }
    };

    const loadAnalytics = async () => {
        if (!selectedClientId) return;
        setAnalyticsError(null);

        try {
            const [report, summary] = await Promise.all([
                getMetaAnalystReport(selectedClientId, {
                    lookbackDays: 7
                }),
                getMetaAnalystSummary(selectedClientId, {
                    lookbackDays: 7
                })
            ]);
            setAnalyticsReport(report);
            setAnalyticsSummary(summary);
        } catch (error: any) {
            console.error('Falha ao carregar analytics:', error);
            setAnalyticsError(String(error?.message || 'Erro ao carregar o Task Analytics.'));
        }
    };

    const handleOpenAnalytics = async () => {
        setIsAnalyticsModalOpen(true);
        if (campaignStatus === 'lancada') {
            await loadAnalytics();
        }
    };

    const handleSyncAnalytics = async () => {
        if (!selectedClientId) return;
        setIsSyncingAnalytics(true);
        setAnalyticsError(null);
        try {
            await syncMetaInsights(selectedClientId, { fetchAll: true, limit: 500 });
            await loadAnalytics();
        } catch (error: any) {
            console.error('Falha ao sincronizar insights:', error);
            setAnalyticsError(String(error?.message || 'Erro ao sincronizar os insights da Meta.'));
        } finally {
            setIsSyncingAnalytics(false);
        }
    };

    const withPreviewCacheBust = (rawUrl: string) => {
        const value = String(rawUrl || '').trim();
        if (!value) return '';
        const sep = value.includes('?') ? '&' : '?';
        return `${value}${sep}v=${taskPagePreviewNonce}`;
    };

    const formatTaskPageDate = (raw: string) => {
        if (!raw) return '';
        const parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) return raw;
        return parsed.toLocaleString('pt-BR');
    };

    const handleOpenTaskPageUrl = (url: string) => {
        const finalUrl = toAbsoluteAssetUrl(url);
        if (!finalUrl) return;
        window.open(finalUrl, '_blank', 'noopener');
    };

    const handleCopyTaskPageUrl = async (url: string) => {
        const finalUrl = toAbsoluteAssetUrl(url);
        if (!finalUrl) return;
        try {
            await navigator.clipboard.writeText(finalUrl);
            setTaskPageLinkCopied(true);
            setTimeout(() => setTaskPageLinkCopied(false), 1800);
        } catch (error) {
            console.error('Falha ao copiar link da Task Page:', error);
        }
    };

    const handleSaveTaskPageLogo = async () => {
        if (!selectedClientId) {
            setTaskPageLogoMessage({
                type: 'error',
                text: 'Selecione um cliente para salvar a logo.'
            });
            return;
        }

        const logoUrl = String(taskPageLogoUrl || '').trim();
        if (logoUrl && !(/^https?:\/\//i.test(logoUrl) || logoUrl.startsWith('/'))) {
            setTaskPageLogoMessage({
                type: 'error',
                text: 'Use uma URL válida (https://...) ou caminho /api/images/...'
            });
            return;
        }

        setTaskPageLogoSaving(true);
        setTaskPageLogoMessage(null);
        try {
            await updateClient(selectedClientId, {
                client_info: {
                    logo_url: logoUrl || null
                }
            });

            setTaskPageLogoMessage({
                type: 'success',
                text: 'Logo salva. A Task Page foi sincronizada para refletir a alteração.'
            });
            setTaskPagePreviewNonce(Date.now());
        } catch (error: any) {
            console.error('Falha ao salvar logo da Task Page:', error);
            setTaskPageLogoMessage({
                type: 'error',
                text: String(error?.message || 'Erro ao salvar logo da empresa.')
            });
        } finally {
            setTaskPageLogoSaving(false);
        }
    };

    const handleSaveTaskPageCustomDomain = async () => {
        if (!selectedClientId) {
            setTaskPageCustomDomainMessage({
                type: 'error',
                text: 'Selecione um cliente para salvar o domínio.'
            });
            return;
        }

        let normalizedDomain = '';
        try {
            normalizedDomain = normalizeCustomDomainInput(taskPageCustomDomain);
        } catch (error: any) {
            setTaskPageCustomDomainMessage({
                type: 'error',
                text: String(error?.message || 'Domínio inválido.')
            });
            return;
        }

        setTaskPageCustomDomainSaving(true);
        setTaskPageCustomDomainMessage(null);
        setTaskPageDomainCheckMessage(null);

        try {
            await updateClient(selectedClientId, {
                client_info: {
                    custom_domain: normalizedDomain || null
                }
            });

            setTaskPageCustomDomain(normalizedDomain);
            setTaskPageCustomDomainMessage({
                type: 'success',
                text: normalizedDomain
                    ? 'Domínio salvo. Configure DNS/Caddy e depois valide o apontamento.'
                    : 'Domínio personalizado removido com sucesso.'
            });
        } catch (error: any) {
            console.error('Falha ao salvar domínio personalizado da Task Page:', error);
            setTaskPageCustomDomainMessage({
                type: 'error',
                text: String(error?.message || 'Erro ao salvar domínio personalizado.')
            });
        } finally {
            setTaskPageCustomDomainSaving(false);
        }
    };

    const handleCheckTaskPageCustomDomain = async () => {
        let normalizedDomain = '';
        try {
            normalizedDomain = normalizeCustomDomainInput(taskPageCustomDomain);
        } catch (error: any) {
            setTaskPageDomainCheckMessage({
                type: 'error',
                text: String(error?.message || 'Domínio inválido.')
            });
            return;
        }

        setTaskPageDomainCheckMessage(null);
        try {
            const result = await resolveTaskPageDomain(normalizedDomain);
            const latestPath = String(result?.latest?.path || '').trim();
            setTaskPageDomainCheckMessage({
                type: 'success',
                text: latestPath
                    ? `Domínio apontado e resolvido para ${latestPath}`
                    : 'Domínio resolvido com sucesso.'
            });
        } catch (error: any) {
            setTaskPageDomainCheckMessage({
                type: 'error',
                text: 'Ainda não foi possível resolver o domínio. Verifique DNS, SSL e configuração do proxy.'
            });
        }
    };


    const handlePickTaskPageLogoFile = () => {
        taskPageLogoInputRef.current?.click();
    };

    const handleTaskPageLogoFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Permite selecionar novamente o mesmo arquivo em sequência
        event.target.value = '';

        if (!file) return;
        if (!selectedClientId) {
            setTaskPageLogoMessage({
                type: 'error',
                text: 'Selecione um cliente antes de subir a logo.'
            });
            return;
        }

        if (!file.type.startsWith('image/')) {
            setTaskPageLogoMessage({
                type: 'error',
                text: 'Arquivo inválido. Envie uma imagem (png/jpg/webp/gif).'
            });
            return;
        }

        if (file.size > 8 * 1024 * 1024) {
            setTaskPageLogoMessage({
                type: 'error',
                text: 'A imagem deve ter no máximo 8MB.'
            });
            return;
        }

        setTaskPageLogoUploading(true);
        setTaskPageLogoMessage(null);
        try {
            const dataBase64 = await readFileAsDataUrl(file);
            const resp = await uploadClientTypebotAvatar(selectedClientId, dataBase64, file.name);
            const savedUrl = String(resp?.url || '').trim();

            if (!savedUrl) {
                throw new Error('Upload concluído, mas sem URL de retorno.');
            }

            await updateClient(selectedClientId, {
                client_info: {
                    logo_url: savedUrl
                }
            });

            setTaskPageLogoUrl(savedUrl);
            setTaskPageLogoMessage({
                type: 'success',
                text: 'Logo enviada e salva com sucesso. A Task Page foi sincronizada automaticamente.'
            });
            setTaskPagePreviewNonce(Date.now());
        } catch (error: any) {
            console.error('Falha no upload da logo da Task Page:', error);
            setTaskPageLogoMessage({
                type: 'error',
                text: String(error?.message || 'Não foi possível enviar a logo.')
            });
        } finally {
            setTaskPageLogoUploading(false);
        }
    };

    const readFileAsDataUrl = (file: File) =>
        new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Falha ao ler arquivo selecionado.'));
            reader.readAsDataURL(file);
        });

    const handlePickTypebotAvatarFile = () => {
        typebotAvatarInputRef.current?.click();
    };

    const handleTypebotAvatarFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Permite selecionar novamente o mesmo arquivo em sequência
        event.target.value = '';

        if (!file) return;
        if (!typebotClientId) {
            setTypebotThemeMessage({
                type: 'error',
                text: 'Selecione um cliente antes de subir avatar.'
            });
            return;
        }

        if (!file.type.startsWith('image/')) {
            setTypebotThemeMessage({
                type: 'error',
                text: 'Arquivo inválido. Envie uma imagem (png/jpg/webp/gif).'
            });
            return;
        }

        if (file.size > 8 * 1024 * 1024) {
            setTypebotThemeMessage({
                type: 'error',
                text: 'A imagem deve ter no máximo 8MB.'
            });
            return;
        }

        setTypebotAvatarUploading(true);
        setTypebotThemeMessage(null);
        try {
            const dataBase64 = await readFileAsDataUrl(file);
            const resp = await uploadClientTypebotAvatar(typebotClientId, dataBase64, file.name);
            const finalUrl = toAbsoluteAssetUrl(String(resp?.url || '').trim());
            if (!finalUrl) {
                throw new Error('Upload concluído, mas sem URL de retorno.');
            }
            setTypebotAvatarUrl(finalUrl);
            if (!typebotAvatarName) {
                setTypebotAvatarName(getBotName());
            }
            setTypebotThemeMessage({
                type: 'success',
                text: 'Imagem enviada com sucesso. Agora clique em "Aplicar avatar no Taskbot".'
            });
        } catch (error: any) {
            console.error('Falha no upload do avatar:', error);
            setTypebotThemeMessage({
                type: 'error',
                text: String(error?.message || 'Não foi possível enviar a imagem.')
            });
        } finally {
            setTypebotAvatarUploading(false);
        }
    };

    if (loading) {
        return <div className="flex items-center justify-center h-screen bg-taskdun-dark text-white">Loading Taskmedia...</div>;
    }

    // --- RENDERERS ---

    const renderPense = () => {
        if (!penseData) return <div>No PENSE data</div>;

        // Direct access like Gemini 3 original
        const data = penseData?.pense?.data || {};
        const cartaMagna = data.parte_i_carta_magna || {};
        const roteiro = data.parte_ii_kit_execucao?.roteiro_video || {};
        const clienteNome = penseData?.cliente?.nome_empresa || "Tech Solutions";

        // Parse JSON stringificado se necessário
        let manifestoTexto = '';
        let elementoDisruptivo = '';
        let oceanoVermelho = 'Analisando mercado...';
        let oceanoAzul = 'Definindo estratégia...';

        try {
            // Check if manifesto_marca is a stringified JSON
            if (typeof cartaMagna.manifesto_marca === 'string' && cartaMagna.manifesto_marca.trim().startsWith('{')) {
                const parsed = JSON.parse(cartaMagna.manifesto_marca);

                // Extract manifesto text
                manifestoTexto = parsed['1.1_manifesto_marca'] || parsed['1_1_Manifesto_da_Marca'] || parsed.manifesto_marca || '';

                // Extract elemento disruptivo
                const ed = parsed['1.2_elemento_disruptivo'] || parsed.elemento_disruptivo;
                elementoDisruptivo = typeof ed === 'object' ? (ed.descricao || ed.nome || JSON.stringify(ed)) : ed || '';

                // Extract oceanos
                const am = parsed['1.3_analise_mercado'] || parsed.analise_mercado;
                if (am && typeof am === 'object') {
                    const ov = am.oceano_vermelho || am.Oceano_Vermelho;
                    const oa = am.oceano_azul || am.Oceano_Azul;
                    // Handle both object {chamada, descricao} and string formats
                    oceanoVermelho = typeof ov === 'object' ? (ov.descricao || ov.chamada || '') : (ov || oceanoVermelho);
                    oceanoAzul = typeof oa === 'object' ? (oa.descricao || oa.slogan || '') : (oa || oceanoAzul);
                }
            } else {
                // Already clean format
                manifestoTexto = cartaMagna.manifesto_marca || '';
                elementoDisruptivo = cartaMagna.elemento_disruptivo || '';

                if (cartaMagna.analise_mercado && typeof cartaMagna.analise_mercado === 'object') {
                    const ov = cartaMagna.analise_mercado.oceano_vermelho;
                    const oa = cartaMagna.analise_mercado.oceano_azul;
                    // Handle both object {chamada, descricao} and string formats
                    oceanoVermelho = typeof ov === 'object' ? (ov.descricao || ov.chamada || JSON.stringify(ov)) : (ov || oceanoVermelho);
                    oceanoAzul = typeof oa === 'object' ? (oa.descricao || oa.slogan || JSON.stringify(oa)) : (oa || oceanoAzul);
                }
            }

            // Fallback: use elemento_disruptivo from root level if not found
            if (!elementoDisruptivo && cartaMagna.elemento_disruptivo) {
                elementoDisruptivo = cartaMagna.elemento_disruptivo;
            }

        } catch (e) {
            console.log('Error parsing P.E.N.S.E. manifesto:', e);
            manifestoTexto = cartaMagna.manifesto_marca || '';
            elementoDisruptivo = cartaMagna.elemento_disruptivo || '';
        }

        return (
            <div ref={penseExportRef} className="w-full h-full bg-slate-900 border border-slate-700 relative overflow-hidden flex flex-col items-center">
                {/* Blueprint Header */}
                <div className="w-full bg-slate-800 p-4 border-b border-slate-600 flex justify-between items-center z-20">
                    <div className="flex flex-col">
                        <h3 className="font-modular text-2xl tracking-widest text-white">P.E.N.S.E.<span className="text-xs align-top">TM</span></h3>
                        <span className="text-[10px] text-gray-400 uppercase">Planejamento Estratégico de Neuromarketing Sistemático e Exclusivo</span>
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-gray-400 italic">Cliente:</p>
                        <p className="text-taskdun-cyan font-bold font-display tracking-wider text-xl">{clienteNome.toUpperCase()}</p>
                    </div>
                </div>

                {/* Scrollable Document Area */}
                <div data-export-pense-content="true" className="flex-1 w-full max-w-4xl p-8 overflow-y-auto space-y-8 relative scrollbar-hide">
                    {/* Decorative Grid Background */}
                    <div data-export-exclude="true" className="absolute inset-0 z-0 opacity-5 pointer-events-none fixed"
                        style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
                    </div>

                    {/* Manifesto */}
                    <div className="relative z-10 border-l-4 border-taskdun-orange bg-slate-800/50 backdrop-blur p-6 rounded-r-lg">
                        <h4 className="text-taskdun-orange font-bold mb-3 uppercase tracking-widest text-sm flex items-center gap-2">
                            <Target size={16} /> Manifesto de Marca
                        </h4>
                        <p className="text-sm text-justify leading-relaxed text-gray-200 font-light">
                            {manifestoTexto || 'Manifesto em processamento...'}
                        </p>
                    </div>

                    {/* Elemento Disruptivo */}
                    <div className="relative z-10 border border-taskdun-cyan rounded-lg overflow-hidden shadow-[0_0_20px_rgba(3,191,254,0.1)]">
                        <div className="bg-taskdun-cyan/10 py-2 px-4 flex justify-between items-center border-b border-taskdun-cyan/30">
                            <span className="font-bold text-taskdun-cyan uppercase tracking-widest text-xs">Elemento Disruptivo (E.D.)</span>
                            <AlertTriangle size={14} className="text-taskdun-cyan" />
                        </div>
                        <div className="p-6 bg-slate-900/90 backdrop-blur">
                            <p className="text-sm text-justify leading-relaxed text-white">
                                {elementoDisruptivo || 'Elemento disruptivo em processamento...'}
                            </p>
                        </div>
                    </div>

                    {/* Matriz Estratégica (Oceano) */}
                    <div className="relative z-10">
                        <h4 className="text-gray-400 font-bold mb-4 text-center uppercase tracking-widest text-xs">Matriz Estratégica de Posicionamento</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-gradient-to-br from-red-900/40 to-black border-l-2 border-red-500 p-5 rounded relative group">
                                <div className="absolute top-2 right-2 text-red-500/20 group-hover:text-red-500 transition-colors">
                                    <Construction size={40} />
                                </div>
                                <h5 className="text-red-500 font-bold text-sm mb-2 uppercase">O Oceano Vermelho</h5>
                                <p className="text-xs text-gray-400 leading-relaxed relative z-10">{oceanoVermelho}</p>
                            </div>
                            <div className="bg-gradient-to-bl from-blue-900/40 to-black border-r-2 border-blue-500 p-5 rounded relative group">
                                <div className="absolute top-2 left-2 text-blue-500/20 group-hover:text-blue-500 transition-colors">
                                    <CheckCircle2 size={40} />
                                </div>
                                <h5 className="text-blue-500 font-bold text-sm mb-2 uppercase text-right">O Oceano Azul</h5>
                                <p className="text-xs text-gray-400 leading-relaxed text-right relative z-10">{oceanoAzul}</p>
                            </div>
                        </div>
                    </div>

                    {/* Roteiro de Video */}
                    <div className="relative z-10 pt-8 border-t border-gray-700">
                        <div className="bg-black border border-gray-700 rounded-lg p-6 font-mono text-sm shadow-2xl">
                            <div className="flex justify-between items-center mb-6 border-b border-gray-800 pb-2">
                                <div className="flex items-center gap-2 text-gray-400">
                                    <Film size={16} />
                                    <span className="uppercase font-bold text-xs">Roteiro de Vídeo: {roteiro.titulo}</span>
                                </div>
                                <span className="text-taskdun-orange text-xs">{roteiro.duracao}</span>
                            </div>

                            <div className="space-y-4">
                                <p className="text-gray-500 uppercase text-xs font-bold">[Cena de Abertura]</p>
                                <p className="text-gray-300 italic pl-4 border-l border-gray-800">{roteiro.cena_abertura}</p>

                                <div className="space-y-3 mt-6">
                                    {Array.isArray(roteiro.dialogos) ? (
                                        roteiro.dialogos.map((line: string, idx: number) => (
                                            <p key={idx} className="text-green-400/80">
                                                {line}
                                            </p>
                                        ))
                                    ) : (
                                        <p className="text-green-400/80 italic">
                                            {roteiro.roteiro || roteiro.script || "Roteiro em desenvolvimento..."}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderVisualId = () => {
        if (!tvidData) return <div>No TVID data</div>;

        // Robust data extraction to handle different JSON structures
        const rawData = tvidData.tvid?.data || tvidData.data || tvidData.tvid || tvidData;
        const data = {
            parte_i_filosofia_visual: rawData?.parte_i_filosofia_visual || {},
            parte_ii_pilares_identidade: rawData?.parte_ii_pilares_identidade || {},
            parte_iii_arquitetura_experiencia: rawData?.parte_iii_arquitetura_experiencia || {}
        };

        const cores = data.parte_ii_pilares_identidade?.paleta_cores || {};
        const typo = data.parte_ii_pilares_identidade?.tipografia || {};
        const arquitetura = data.parte_iii_arquitetura_experiencia || {};

        // Handle nested components issue (double nesting protection)
        const componentesRaw = arquitetura.componentes || {};
        const botoes = componentesRaw.botoes || (componentesRaw.componentes && componentesRaw.componentes.botoes) || {};
        const estiloElementos = componentesRaw.estilo_elementos || (componentesRaw.componentes && componentesRaw.componentes.estilo_elementos) || "";

        const gridInfo = arquitetura.principios_layout?.grid || (componentesRaw.principios_layout && componentesRaw.principios_layout.grid) || "";
        const composicaoInfo = arquitetura.principios_layout?.composicao || (componentesRaw.principios_layout && componentesRaw.principios_layout.composicao) || "";
        const conceitoCentralText = toDisplayText(data.parte_i_filosofia_visual?.conceito_central, 'Conceito visual em processamento...');
        const metaforaVisualText = toDisplayText(data.parte_i_filosofia_visual?.metafora_visual, 'Metáfora visual sendo definida...');
        const fontePrincipalFamilia = toDisplayText(typo.fonte_principal?.familia || typo.fonte_principal, 'Font');
        const fontePesos = toDisplayList(typo.fonte_principal?.pesos);
        const fonteUsoTitulos = toDisplayText(typo.fonte_principal?.uso_titulos, '');
        const fonteUsoCorpo = toDisplayText(typo.fonte_principal?.uso_corpo, '');
        const gridInfoText = toDisplayText(gridInfo, '');
        const composicaoInfoText = toDisplayText(composicaoInfo, '');
        const botoesTipoText = toDisplayText(botoes?.tipo || botoes, 'Standard');

        return (
            <div ref={visualExportRef} className="w-full h-full bg-[#0b0e14] border border-gray-800 relative flex flex-col">

                {/* Sub-Navigation Header */}
                <div className="bg-gray-900 border-b border-gray-800 p-4 flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-taskdun-cyan/20 p-2 rounded">
                            <Layers className="text-taskdun-cyan w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl font-modular text-white tracking-widest">TASK VISUAL ID <span className="text-xs text-gray-500 font-sans ml-1">v3.0</span></h2>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wider">Tecnologia que respira tradição</p>
                        </div>
                    </div>

                    <div className="flex bg-black p-1 rounded-lg border border-gray-800">
                        <button
                            onClick={() => setVisualTab('concept')}
                            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${visualTab === 'concept' ? 'bg-gray-800 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}
                        >
                            Conceito
                        </button>
                        <button
                            onClick={() => setVisualTab('system')}
                            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${visualTab === 'system' ? 'bg-taskdun-cyan text-black shadow-neon-cyan' : 'text-gray-500 hover:text-white'}`}
                        >
                            Sistema Visual
                        </button>
                        <button
                            onClick={() => setVisualTab('ads')}
                            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${visualTab === 'ads' ? 'bg-taskdun-orange text-black shadow-neon-orange' : 'text-gray-500 hover:text-white'}`}
                        >
                            Social Ads <span className="bg-white/20 px-1.5 rounded text-[9px]">NEW</span>
                        </button>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto p-8 relative">

                    {/* Concept Tab */}
                    {visualTab === 'concept' && (
                        <div data-export-tvid-section="concept" className="flex flex-col items-center justify-center h-full text-center max-w-3xl mx-auto animate-in fade-in duration-500">
                            <Target className="w-20 h-20 text-taskdun-cyan mb-6 opacity-80" />
                            <h3 className="text-3xl font-modular text-white mb-6">Filosofia Visual</h3>
                            <p className="text-lg text-gray-300 italic leading-relaxed border-l-4 border-taskdun-cyan pl-6 text-left">
                                "{conceitoCentralText}"
                            </p>
                            <div className="mt-12 bg-gray-900 p-6 rounded-lg border border-gray-800 max-w-xl">
                                <h4 className="text-taskdun-orange font-bold uppercase text-xs mb-2">Metáfora Visual</h4>
                                <p className="text-sm text-gray-400">{metaforaVisualText}</p>
                            </div>
                        </div>
                    )}

                    {/* System Visual Tab */}
                    {visualTab === 'system' && (
                        <div data-export-tvid-section="system" className="space-y-12 animate-in slide-in-from-right-4 duration-500">
                            {/* Color Palette Section */}
                            <div>
                                <h3 className="flex items-center gap-2 text-white font-bold uppercase tracking-wider mb-6 border-b border-gray-800 pb-2">
                                    <Palette size={18} className="text-taskdun-cyan" /> Paleta Cromática
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                                    {Object.entries(cores).map(([key, color]: [string, any]) => {
                                        const colorHex = toDisplayColorHex(color?.hex || color?.cor || color?.codigo || color, '#1f2937');
                                        const colorNome = toDisplayText(color?.nome || color?.name || key, key);
                                        const colorUso = toDisplayText(color?.uso || color?.descricao || color?.description, '');

                                        return (
                                            <div key={key} className="group cursor-pointer">
                                                <div
                                                    className="h-32 w-full rounded-t-lg shadow-lg relative overflow-hidden transition-transform group-hover:scale-105"
                                                    style={{ backgroundColor: colorHex }}
                                                >
                                                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/20"></div>
                                                </div>
                                                <div className="bg-gray-900 border border-gray-800 border-t-0 rounded-b-lg p-3">
                                                    <p className="text-white font-bold text-sm">{colorNome}</p>
                                                    <p className="text-taskdun-cyan text-xs font-mono mb-2">{colorHex}</p>
                                                    <p className="text-gray-500 text-[10px] leading-tight">{colorUso}</p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Typography Section */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                <div>
                                    <h3 className="flex items-center gap-2 text-white font-bold uppercase tracking-wider mb-6 border-b border-gray-800 pb-2">
                                        <Type size={18} className="text-taskdun-cyan" /> Tipografia
                                    </h3>
                                    <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-lg">
                                        <h1 className="text-4xl font-bold text-white mb-2">{fontePrincipalFamilia}</h1>
                                        <div className="flex space-x-4 text-gray-400 text-sm mb-6">
                                            {fontePesos.map((w: string) => <span key={w}>Weight {w}</span>)}
                                        </div>
                                        <div className="space-y-4">
                                            <div className="p-3 bg-black/40 rounded border border-gray-800">
                                                <p className="text-xs text-gray-500 uppercase mb-1">Headlines</p>
                                                <p className="text-white text-lg font-bold">{fonteUsoTitulos}</p>
                                            </div>
                                            <div className="p-3 bg-black/40 rounded border border-gray-800">
                                                <p className="text-xs text-gray-500 uppercase mb-1">Body</p>
                                                <p className="text-gray-300 text-sm">{fonteUsoCorpo}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h3 className="flex items-center gap-2 text-white font-bold uppercase tracking-wider mb-6 border-b border-gray-800 pb-2">
                                        <Layout size={18} className="text-taskdun-cyan" /> Arquitetura
                                    </h3>
                                    <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-lg h-full flex flex-col justify-center space-y-6">
                                        <div>
                                            <h5 className="text-taskdun-cyan font-bold text-sm mb-1">Grid System</h5>
                                            <p className="text-gray-400 text-xs">{gridInfoText}</p>
                                        </div>
                                        <div>
                                            <h5 className="text-taskdun-cyan font-bold text-sm mb-1">Composição</h5>
                                            <p className="text-gray-400 text-xs">{composicaoInfoText}</p>
                                        </div>
                                        <div>
                                            <h5 className="text-taskdun-cyan font-bold text-sm mb-1">Botões</h5>
                                            <p className="text-gray-400 text-xs">{botoesTipoText}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Social Ads Tab */}
                    {visualTab === 'ads' && (
                        <div data-export-tvid-section="ads" className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="mb-6 flex justify-between items-end">
                                <div>
                                    <h3 className="text-white font-bold uppercase tracking-wider flex items-center gap-2"><ImageIcon size={18} className="text-taskdun-orange" /> Cards de Campanha & Copywriting</h3>
                                    <p className="text-gray-500 text-xs mt-1">Materiais prontos para distribuição. Baixe os criativos e copie os textos.</p>
                                </div>
                            </div>

                            <div data-export-ads-grid="true" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                {campaigns.map((ad) => (
                                    <div key={ad.id} className="bg-gray-900/60 border border-gray-800 rounded-xl overflow-hidden shadow-xl flex flex-col group hover:border-taskdun-orange/50 transition-colors">
                                        <div className="px-4 py-3 border-b border-gray-800">
                                            <h4 className="text-base font-modular text-white text-center">{ad.title}</h4>
                                        </div>
                                        {/* Image Header */}
                                        <div className="w-full bg-black relative overflow-hidden border-b border-gray-800">
                                            <img src={ad.image} alt={ad.title} className="w-full aspect-square object-cover bg-black opacity-95 group-hover:opacity-100 transition-opacity" />
                                            <div className="absolute top-0 left-0 w-full p-4 bg-gradient-to-b from-black/80 to-transparent flex justify-between items-start">
                                                <span data-export-exclude="true" className="bg-taskdun-orange text-black font-bold text-[10px] px-2 py-1 rounded uppercase tracking-wider shadow-neon-orange">{ad.stage}</span>
                                                <button
                                                    onClick={() => handleDownloadCreative(ad)}
                                                    disabled={downloadingCardId === ad.id}
                                                    className="bg-black/60 hover:bg-white text-white hover:text-black p-2 rounded-full backdrop-blur-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                                    title="Baixar Criativo"
                                                    data-export-exclude="true"
                                                >
                                                    {downloadingCardId === ad.id ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Content Body */}
                                        <div className="p-4 flex-1 flex flex-col">
                                            <div className="flex justify-between items-center mb-4">
                                                <span data-export-exclude="true" className="text-xs text-gray-400 uppercase tracking-wider">{ad.stage}</span>
                                                <span data-export-exclude="true" className="flex items-center gap-1 text-[10px] text-green-500 font-mono border border-green-500/30 px-2 py-0.5 rounded bg-green-900/10">
                                                    <CheckCircle2 size={10} /> {ad.status}
                                                </span>
                                            </div>

                                            {/* Copy Text Area */}
                                            <div data-export-ads-copy-box="true" className="bg-black border border-taskdun-cyan/70 rounded-lg p-4 mb-4 relative group/copy flex-1 min-h-[220px]">
                                                <div data-export-exclude="true" className="absolute top-2 right-2 opacity-0 group-hover/copy:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={() => handleCopy(ad.copy, ad.id)}
                                                        className={`p-1.5 rounded transition-colors ${copiedId === ad.id ? 'bg-green-500 text-black' : 'bg-gray-800 text-gray-400 hover:text-white'}`}
                                                    >
                                                        {copiedId === ad.id ? <Check size={14} /> : <Copy size={14} />}
                                                    </button>
                                                </div>
                                                <h5 data-export-ads-copy-title="true" className="text-3xl text-white font-bold leading-none mb-3 text-center">Copy</h5>
                                                <pre data-export-ads-copy-body="true" className="font-mono text-[11px] text-gray-300 whitespace-pre-wrap leading-relaxed h-[160px] overflow-y-auto pr-1">
                                                    {ad.copy}
                                                </pre>
                                            </div>

                                            {/* Actions Footer */}
                                            <div data-export-exclude="true" className="flex gap-3 mt-auto">
                                                <button
                                                    onClick={() => handleToggleCreativeSelection(ad.id)}
                                                    className={`flex-1 font-bold py-3 px-4 rounded shadow-lg flex items-center justify-center gap-2 transition-all ${
                                                        selectedCreativeIds.includes(ad.id)
                                                            ? 'bg-gradient-to-r from-green-600 to-green-500 text-black'
                                                            : 'bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-600 hover:to-blue-500 text-white opacity-80 hover:opacity-100'
                                                    }`}
                                                >
                                                    {selectedCreativeIds.includes(ad.id) ? <CheckCircle2 size={16} /> : <Layers size={16} />}
                                                    <span className="font-modular tracking-wider text-sm">
                                                        {selectedCreativeIds.includes(ad.id) ? 'NO PLANO DE MÍDIA' : 'USAR NO LAUNCH'}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const renderTaskPages = () => {
        const page = taskPagesResolved;
        const previewUrl = withPreviewCacheBust(page?.previewUrl || page?.publicUrl || '');
        const accessUrl = page?.publicUrl || page?.previewUrl || '';
        const editorUrl = page?.editorUrl || '';
        const currentLogoUrl = page?.companyLogoUrl || toAbsoluteAssetUrl(taskPageLogoUrl);
        const clientSegment = String(page?.clientSegment || selectedClientId || '').trim();
        const latestRelativePath = clientSegment
            ? `/api/pages/${encodeURIComponent(clientSegment)}/latest.html`
            : '';
        const latestPublicUrl = toAbsoluteAssetUrl(latestRelativePath);
        const normalizedDomainPreview = (() => {
            try {
                return normalizeCustomDomainInput(taskPageCustomDomain);
            } catch {
                return '';
            }
        })();
        const caddySnippet = normalizedDomainPreview
            ? `${normalizedDomainPreview} {\n  reverse_proxy backend:3000\n}`
            : '';

        if (!page) {
            return (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 p-10 relative overflow-hidden text-center">
                    <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-taskdun-orange/10 via-gray-900 to-black pointer-events-none"></div>
                    <Monitor className="w-20 h-20 text-taskdun-orange/70 mb-5 relative z-10" />
                    <h3 className="text-3xl font-modular text-white mb-3 relative z-10">TASK PAGES</h3>
                    <p className="text-gray-400 max-w-2xl relative z-10">
                        Ainda não existe uma landing page publicada para este cliente.
                        Assim que o output for gerado, ela aparecerá aqui para validação e abertura por link direto.
                    </p>
                    <div className="relative z-10 mt-6 w-full max-w-2xl rounded border border-gray-800 bg-black/50 p-4 text-left">
                        <p className="text-[10px] text-gray-500 uppercase font-bold mb-2">Instruções de apontamento</p>
                        <p className="text-xs text-gray-300 mb-1">
                            <strong>DNS:</strong> CNAME <span className="font-mono">{normalizedDomainPreview || 'lp.cliente.com'}</span> apontando para <span className="font-mono">api.taskdun.com.br</span>.
                        </p>
                        <p className="text-xs text-gray-300 mb-2">
                            <strong>Caddy:</strong> reverse proxy para o backend da Taskdun.
                        </p>
                        <pre className="text-[10px] text-gray-400 whitespace-pre-wrap leading-relaxed border border-gray-800 rounded bg-black/60 p-2">
                            {caddySnippet || `lp.cliente.com {\n  reverse_proxy backend:3000\n}`}
                        </pre>
                    </div>
                </div>
            );
        }

        return (
            <div className="w-full h-full bg-[#0b0e14] relative flex flex-col">
                <div className="border-b border-gray-800 bg-gray-900/70 px-5 py-4 flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
                    <div className="min-w-0">
                        <h3 className="text-white text-xl font-modular tracking-wider truncate">{page.title || 'Task Page'}</h3>
                        <div className="text-xs text-gray-400 mt-1 flex flex-wrap items-center gap-2">
                            <span className="uppercase tracking-wider">{page.provider || 'task_pages'}</span>
                            <span className="text-gray-600">|</span>
                            <span className="uppercase">{page.status || 'processing'}</span>
                            {page.updatedAt ? (
                                <>
                                    <span className="text-gray-600">|</span>
                                    <span>Atualizado em {formatTaskPageDate(page.updatedAt)}</span>
                                </>
                            ) : null}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {accessUrl ? (
                            <button
                                onClick={() => handleOpenTaskPageUrl(accessUrl)}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold hover:bg-cyan-400 transition-colors"
                            >
                                <ExternalLink size={14} />
                                Abrir Página
                            </button>
                        ) : null}

                        {accessUrl ? (
                            <button
                                onClick={() => handleCopyTaskPageUrl(accessUrl)}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-gray-800 text-white text-xs font-bold hover:bg-gray-700 transition-colors border border-gray-700"
                            >
                                {taskPageLinkCopied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                                {taskPageLinkCopied ? 'Link copiado' : 'Copiar Link'}
                            </button>
                        ) : null}

                        {editorUrl ? (
                            <button
                                onClick={() => handleOpenTaskPageUrl(editorUrl)}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-gray-800 text-white text-xs font-bold hover:bg-gray-700 transition-colors border border-gray-700"
                            >
                                <ArrowRight size={14} />
                                Abrir Editor
                            </button>
                        ) : null}
                    </div>
                </div>

                <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] min-h-0">
                    <div className="p-4 min-h-0">
                        <div className="w-full h-full min-h-[420px] border border-gray-800 rounded-lg overflow-hidden bg-black">
                            {previewUrl ? (
                                <iframe
                                    src={previewUrl}
                                    title="Task Page Preview"
                                    className="w-full h-full border-0 bg-black"
                                    allow="camera; microphone; clipboard-read; clipboard-write"
                                />
                            ) : (
                                <div className="h-full flex items-center justify-center text-sm text-gray-400 p-6 text-center">
                                    Sem URL de preview para renderizar dentro do painel. Use o botão de acesso direto.
                                </div>
                            )}
                        </div>
                    </div>

                    <aside className="border-t xl:border-t-0 xl:border-l border-gray-800 bg-black/30 p-4 space-y-4 overflow-y-auto">
                        <div className="bg-black/40 border border-gray-800 rounded p-3">
                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">Link público</p>
                            <p className="text-xs text-gray-200 break-all">{accessUrl || 'N/A'}</p>
                        </div>

                        <div className="bg-black/40 border border-gray-800 rounded p-3">
                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">Link de preview</p>
                            <p className="text-xs text-gray-200 break-all">{previewUrl || 'N/A'}</p>
                        </div>

                        {editorUrl ? (
                            <div className="bg-black/40 border border-gray-800 rounded p-3">
                                <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">Link de edição</p>
                                <p className="text-xs text-gray-200 break-all">{editorUrl}</p>
                            </div>
                        ) : null}

                        <div className="bg-black/40 border border-gray-800 rounded p-3 space-y-3">
                            <p className="text-[10px] text-gray-500 font-bold uppercase">Logo da empresa (Task Pages)</p>
                            <input
                                ref={taskPageLogoInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleTaskPageLogoFileChange}
                                className="hidden"
                            />

                            <input
                                value={taskPageLogoUrl}
                                onChange={(e) => setTaskPageLogoUrl(e.target.value)}
                                className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                placeholder="https://.../logo.png ou /api/images/.../logo.png"
                            />

                            <button
                                onClick={handlePickTaskPageLogoFile}
                                disabled={taskPageLogoUploading}
                                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold hover:bg-cyan-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {taskPageLogoUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                {taskPageLogoUploading ? 'Enviando logo...' : 'Upload de arquivo'}
                            </button>

                            <button
                                onClick={handleSaveTaskPageLogo}
                                disabled={taskPageLogoSaving || taskPageLogoUploading}
                                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-gray-800 text-white text-xs font-bold hover:bg-gray-700 transition-colors border border-gray-700 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {taskPageLogoSaving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                {taskPageLogoSaving ? 'Salvando...' : 'Salvar URL manual'}
                            </button>

                            {currentLogoUrl ? (
                                <div className="border border-gray-800 rounded bg-black/50 p-2">
                                    <img src={currentLogoUrl} alt="Logo atual da empresa" className="w-full h-16 object-contain" />
                                </div>
                            ) : null}

                            {taskPageLogoMessage ? (
                                <p className={`text-[11px] ${taskPageLogoMessage.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                                    {taskPageLogoMessage.text}
                                </p>
                            ) : null}

                            <p className="text-[11px] text-gray-500">
                                A logo é exibida no canto superior esquerdo da LP e aplicada automaticamente após salvar/upload.
                            </p>
                        </div>

                        <div className="bg-black/40 border border-gray-800 rounded p-3 space-y-3">
                            <p className="text-[10px] text-gray-500 font-bold uppercase">Modo do Taskbot na LP</p>
                            <div className="rounded border border-gray-800 bg-black/50 px-3 py-2 text-xs text-gray-300">
                                Configuração fixa do produto: <strong className="text-white">INLINE + BUBBLE</strong>.
                            </div>
                            <p className="text-[11px] text-gray-500">
                                A próxima geração da Task Page já sai com os dois formatos ativos, sem seleção manual.
                            </p>
                        </div>

                        <div className="bg-black/40 border border-gray-800 rounded p-3 space-y-3">
                            <p className="text-[10px] text-gray-500 font-bold uppercase">Domínio personalizado</p>

                            <input
                                value={taskPageCustomDomain}
                                onChange={(e) => {
                                    setTaskPageCustomDomain(e.target.value);
                                    setTaskPageCustomDomainMessage(null);
                                    setTaskPageDomainCheckMessage(null);
                                }}
                                className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                placeholder="lp.cliente.com"
                            />

                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={handleSaveTaskPageCustomDomain}
                                    disabled={taskPageCustomDomainSaving}
                                    className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold hover:bg-cyan-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {taskPageCustomDomainSaving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                    {taskPageCustomDomainSaving ? 'Salvando...' : 'Salvar domínio'}
                                </button>

                                <button
                                    onClick={handleCheckTaskPageCustomDomain}
                                    disabled={!taskPageCustomDomain.trim()}
                                    className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-gray-800 text-white text-xs font-bold hover:bg-gray-700 transition-colors border border-gray-700 disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    <Shield size={14} />
                                    Verificar apont.
                                </button>
                            </div>

                            <div className="rounded border border-gray-800 bg-black/50 p-2">
                                <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Target fixo da landing</p>
                                <p className="text-[11px] text-gray-300 break-all">{latestPublicUrl || 'N/A'}</p>
                                {latestPublicUrl ? (
                                    <button
                                        onClick={() => handleCopyTaskPageUrl(latestPublicUrl)}
                                        className="mt-2 inline-flex items-center gap-1 text-[10px] text-taskdun-cyan hover:text-cyan-300"
                                    >
                                        <Copy size={11} />
                                        Copiar URL latest
                                    </button>
                                ) : null}
                            </div>

                            <div className="rounded border border-gray-800 bg-black/50 p-2 text-[11px] text-gray-300 space-y-1">
                                <p><strong>DNS:</strong> crie CNAME <span className="font-mono">{normalizedDomainPreview || 'lp.cliente.com'}</span> apontando para <span className="font-mono">api.taskdun.com.br</span>.</p>
                                <p><strong>Caddy:</strong> basta reverse proxy para o backend. O servidor resolve automaticamente a latest Task Page por domínio.</p>
                            </div>

                            {caddySnippet ? (
                                <div className="rounded border border-gray-800 bg-black/70 p-2">
                                    <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Snippet Caddy</p>
                                    <pre className="text-[10px] text-gray-300 whitespace-pre-wrap leading-relaxed">{caddySnippet}</pre>
                                    <button
                                        onClick={async () => {
                                            try {
                                                await navigator.clipboard.writeText(caddySnippet);
                                            } catch (error) {
                                                console.error('Falha ao copiar snippet do Caddy:', error);
                                            }
                                        }}
                                        className="mt-2 inline-flex items-center gap-1 text-[10px] text-taskdun-cyan hover:text-cyan-300"
                                    >
                                        <Copy size={11} />
                                        Copiar snippet
                                    </button>
                                </div>
                            ) : null}

                            {taskPageCustomDomainMessage ? (
                                <p className={`text-[11px] ${taskPageCustomDomainMessage.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                                    {taskPageCustomDomainMessage.text}
                                </p>
                            ) : null}

                            {taskPageDomainCheckMessage ? (
                                <p className={`text-[11px] ${taskPageDomainCheckMessage.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                                    {taskPageDomainCheckMessage.text}
                                </p>
                            ) : null}
                        </div>

                        <div className="bg-taskdun-orange/10 border border-taskdun-orange/40 rounded p-3 text-xs text-gray-300 leading-relaxed">
                            Esta visão é por cliente. Cada cliente terá sua própria URL de Task Page dentro do Taskmedia.
                        </div>
                    </aside>
                </div>
            </div>
        );
    };

    const renderDigital = () => {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 p-10 relative overflow-hidden">
                {/* Background Effects */}
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-red-900/10 via-gray-900 to-black pointer-events-none"></div>

                <h2 className="text-4xl font-modular text-white mb-2 z-10">TASK DIGITAL</h2>
                <p className="text-gray-400 max-w-lg mb-12 text-center z-10">Arsenal de alta performance para dominação digital.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 z-10 w-full max-w-5xl">
                    {/* Card 1 */}
                    <button
                        onClick={() => handleOpenDev('TASK SOCIAL MEDIA')}
                        className="group bg-gray-800/50 border border-gray-700 hover:border-white p-8 rounded-xl flex flex-col items-center text-center transition-all duration-300 hover:bg-gray-800 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)] hover:-translate-y-2"
                    >
                        <Share2 className="w-16 h-16 text-gray-500 group-hover:text-white mb-6 transition-colors" />
                        <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-wider">Task Social Media</h3>
                        <p className="text-sm text-gray-500 group-hover:text-gray-300">Agendamento e gestão de posts em todas as redes.</p>
                    </button>

                    {/* Card 2 */}
                    <button
                        onClick={() => handleOpenDev('TASK TRAFFIC ANALYST')}
                        className="group bg-gray-800/50 border border-gray-700 hover:border-white p-8 rounded-xl flex flex-col items-center text-center transition-all duration-300 hover:bg-gray-800 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)] hover:-translate-y-2"
                    >
                        <BarChart className="w-16 h-16 text-gray-500 group-hover:text-white mb-6 transition-colors" />
                        <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-wider">Task Traffic Analyst</h3>
                        <p className="text-sm text-gray-500 group-hover:text-gray-300">Otimização de tráfego pago com inteligência preditiva.</p>
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className="flex h-screen overflow-hidden bg-taskdun-dark">
            {/* Left Menu */}
            <div className="w-72 flex flex-col justify-center p-6 space-y-6 border-r border-gray-800 bg-taskdun-darker relative z-10">
                <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Taskmedia Control</h2>

                <button
                    onClick={() => setActiveTab('pense')}
                    className={`w-full py-5 px-4 font-modular text-lg tracking-wider rounded transition-all transform hover:scale-105 shadow-lg text-left
            ${activeTab === 'pense' ? 'bg-taskdun-orange text-black shadow-neon-orange' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                >
                    P.E.N.S.E.
                </button>

                <button
                    onClick={() => setActiveTab('visual_id')}
                    className={`w-full py-5 px-4 font-modular text-lg tracking-wider rounded transition-all transform hover:scale-105 shadow-lg text-left
            ${activeTab === 'visual_id' ? 'bg-taskdun-cyan text-black shadow-neon-cyan' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                >
                    TASK VISUAL ID
                </button>

                <button
                    onClick={() => setActiveTab('digital')}
                    className={`w-full py-5 px-4 font-modular text-lg tracking-wider rounded transition-all transform hover:scale-105 shadow-lg relative overflow-hidden group text-left
            ${activeTab === 'digital' ? 'bg-red-600 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)]' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                >
                    <div className="relative z-10 flex items-center justify-between">
                        <span>TASK DIGITAL</span>
                        <MousePointer2 className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                </button>

                <button
                    onClick={() => handleOpenBotModal()}
                    className={`w-full py-5 px-4 font-modular text-lg tracking-wider rounded transition-all transform hover:scale-105 shadow-lg mt-10 text-left
            ${isBotModalOpen ? 'bg-taskdun-cyan text-black shadow-neon-cyan' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                >
                    TESTAR TASKBOT
                </button>

                <button
                    onClick={() => setActiveTab('pages')}
                    className={`w-full py-5 px-4 font-modular text-lg tracking-wider rounded transition-all transform hover:scale-105 shadow-lg text-left
            ${activeTab === 'pages' ? 'bg-taskdun-orange text-black shadow-neon-orange' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                >
                    TASK PAGES
                </button>

            </div>

            {/* Main Content (Blueprint) */}
            <div className="flex-1 p-8 relative flex flex-col">
                {/* Top Bar */}
                <div className="flex flex-col gap-4 mb-6">
                    <div className="flex justify-between items-center">
                        <h1 className="text-xl font-bold uppercase tracking-widest text-white border-b border-gray-700 pb-2 flex-1">
                            Blueprint de Campanha, Identidade Visual e Mídias
                        </h1>
                        <div className="ml-4 flex space-x-2">
                            {(activeTab === 'pense' || activeTab === 'visual_id') && (
                                <button
                                    onClick={exportActiveViewToPdf}
                                    disabled={isExportingPdf}
                                    className="px-3 py-2 bg-taskdun-cyan text-black rounded font-bold text-xs tracking-wide hover:bg-cyan-400 transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
                                    title="Baixar PDF"
                                >
                                    {isExportingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                    {activeTab === 'pense' ? 'BAIXAR P.E.N.S.E PDF' : 'BAIXAR TASK VISUAL ID PDF'}
                                </button>
                            )}
                            <button className="p-2 bg-gray-800 rounded hover:bg-gray-700 text-white" title="Maximizar (em breve)"><Maximize2 size={18} /></button>
                            <button
                                onClick={onBack}
                                className="p-2 bg-gray-800 rounded hover:bg-gray-700 text-red-500 hover:text-red-400 transition-colors"
                                title="Fechar"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="rounded-xl border border-gray-800 bg-black/40 px-4 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className={`inline-flex items-center gap-2 border px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${STATUS_META[campaignStatus].tone}`}>
                                <CheckCircle2 size={14} />
                                {STATUS_META[campaignStatus].label}
                            </span>
                            <span className="text-xs text-gray-400 uppercase tracking-wider">
                                {selectedCampaignCards.length} criativo(s) selecionado(s) para mídia
                            </span>
                            <span className={`text-xs uppercase tracking-wider ${isMetaConnected ? 'text-green-400' : 'text-amber-300'}`}>
                                Meta {isMetaConnected ? 'conectada' : 'pendente'}
                            </span>
                            <span className="text-xs text-gray-500 uppercase tracking-wider">
                                Prontidão {readinessScore}%
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                onClick={() => void handleApproveCampaign()}
                                disabled={!selectedClientId || !['rascunho', 'revisao'].includes(campaignStatus) || isApprovingCampaign}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {isApprovingCampaign ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                {isApprovingCampaign ? 'Aprovando...' : 'Aprovar campanha'}
                            </button>

                            <button
                                onClick={() => setIsLaunchModalOpen(true)}
                                disabled={!selectedClientId || campaignStatus !== 'aprovada'}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-taskdun-orange text-black text-xs font-bold uppercase tracking-wider hover:brightness-110 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                <Rocket size={14} />
                                Lançar campanha
                            </button>

                            <button
                                onClick={() => void handleOpenAnalytics()}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded border border-gray-700 bg-gray-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors"
                            >
                                <BarChart size={14} />
                                Task Analytics
                            </button>
                        </div>
                    </div>

                    {launchSuccessMessage ? (
                        <div className="rounded border border-green-500/30 bg-green-500/10 px-4 py-2 text-sm text-green-300">
                            {launchSuccessMessage}
                        </div>
                    ) : null}

                    {launchError ? (
                        <div className="rounded border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">
                            {launchError}
                        </div>
                    ) : null}
                </div>

                {/* Render Active View */}
                <div className="flex-1 border-2 border-gray-800 rounded-lg overflow-hidden relative shadow-2xl">
                    {activeTab === 'pense' && renderPense()}
                    {activeTab === 'visual_id' && renderVisualId()}
                    {activeTab === 'digital' && renderDigital()}
                    {activeTab === 'pages' && renderTaskPages()}
                </div>

                <div className="mt-4 text-center text-[11px] uppercase tracking-[0.2em] text-gray-500">
                    Powered by Taskdun Deep Tech
                </div>
            </div>

            {/* Taskbot Modal (embed + install) */}
            <Modal
                isOpen={isBotModalOpen}
                onClose={() => setIsBotModalOpen(false)}
                title={isTypebot ? 'Taskbot Simulator' : 'Nexus Chatbot Simulator (Legacy)'}
                maxWidth="max-w-6xl"
            >
                <div className="flex h-[750px] bg-taskdun-dark">

                    {/* Main Area: Chat + Config Side-by-Side */}
                    <div className="flex-1 flex">

                        {isTypebot ? (
                            <div className="flex-1 bg-black/50 p-8 flex flex-col border-r border-gray-800 relative overflow-hidden">
                                <div className="absolute inset-0 bg-grid-pattern opacity-5 pointer-events-none"></div>
                                <div className="flex items-center justify-between mb-4 relative z-10">
                                    <div>
                                        <h3 className="text-white font-bold">Teste do Taskbot</h3>
                                        <p className="text-xs text-gray-500">Embed do viewer publicado. Use para validar fluxo antes de instalar.</p>
                                    </div>
                                    {typebotViewerUrl ? (
                                        <button
                                            onClick={() => window.open(typebotViewerUrl, '_blank', 'noopener')}
                                            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-xs rounded-lg border border-gray-700"
                                        >
                                            Abrir teste
                                        </button>
                                    ) : null}
                                </div>

                                <div className="flex-1 bg-black/30 border border-gray-800 rounded-2xl overflow-hidden relative z-10">
                                    {typebotViewerUrl ? (
                                        <iframe
                                            src={typebotViewerUrl}
                                            title="Taskbot"
                                            className="w-full h-full border-0 bg-black"
                                            allow="camera; microphone; clipboard-read; clipboard-write"
                                        />
                                    ) : (
                                        <div className="h-full flex items-center justify-center text-sm text-gray-400 p-8 text-center">
                                            Este bot ainda não está publicado (link de teste ausente). Rode a orquestração novamente.
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            /* Chat Simulator (Phone View) - Azure (legado) */
                            <div className="flex-1 bg-black/50 p-8 flex items-center justify-center border-r border-gray-800 relative overflow-hidden">
                                {/* Cyber Grid Background */}
                                <div className="absolute inset-0 bg-grid-pattern opacity-5 pointer-events-none"></div>

                                <div className="w-[380px] h-[680px] bg-white rounded-[3rem] border-8 border-gray-900 shadow-2xl overflow-hidden relative flex flex-col">
                                    {/* Notch */}
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-6 bg-gray-900 rounded-b-xl z-20"></div>

                                    {/* Chat Header */}
                                    <div className="bg-taskdun-darker p-4 pt-10 text-center border-b border-gray-800 relative z-10 transition-colors duration-300">
                                        <div className="w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center shadow-lg overflow-hidden border-2 border-white/20">
                                            <img src={botAvatar} alt="Bot Avatar" className="w-full h-full object-cover" />
                                        </div>
                                        <h3 className="text-white font-bold text-sm">{getBotName()}</h3>
                                        <p className="text-gray-400 text-[10px]">{chatbotData?.data?.chatbot_config?.cargo || 'Concierge Digital'}</p>
                                    </div>

                                    {/* Chat Messages */}
                                    <div className="flex-1 bg-gray-50 overflow-y-auto p-4 space-y-4">
                                        {chatHistory.map((msg, idx) => (
                                            <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-[80%] p-3 rounded-2xl text-sm shadow-sm ${msg.sender === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none'}`}>
                                                    {msg.text}
                                                </div>
                                            </div>
                                        ))}
                                        {isTyping && (
                                            <div className="flex justify-start">
                                                <div className="bg-white border border-gray-200 p-3 rounded-2xl rounded-bl-none shadow-sm flex items-center gap-1">
                                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></span>
                                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></span>
                                                </div>
                                            </div>
                                        )}
                                        <div ref={chatEndRef} />
                                    </div>

                                    {/* Chat Input */}
                                    <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={chatInput}
                                            onChange={(e) => setChatInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
                                            placeholder="Digite sua resposta..."
                                            className="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                        />
                                        <button
                                            onClick={handleSendChatMessage}
                                            className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors shadow-lg"
                                            title="Enviar mensagem"
                                        >
                                            <Send size={18} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Config Panel */}
                        <div className="w-[450px] bg-taskdun-darker flex flex-col">
                            {/* Tabs */}
                            <div className="flex border-b border-gray-800">
                                <button
                                    onClick={() => setBotTab('overview')}
                                    className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider ${botTab === 'overview' ? 'text-taskdun-cyan border-b-2 border-taskdun-cyan bg-white/5' : 'text-gray-500 hover:text-white'}`}
                                >
                                    Visão Geral
                                </button>
                                <button
                                    onClick={() => setBotTab('install')}
                                    className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider ${botTab === 'install' ? 'text-green-400 border-b-2 border-green-400 bg-white/5' : 'text-gray-500 hover:text-white'}`}
                                >
                                    Instalar Chatbot
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 relative">
                                {botTab === 'overview' && (
                                    <div className="space-y-8 animate-in fade-in">
                                        {isTypebot && (
                                            <div className="space-y-4">
                                                <h4 className="text-white font-bold text-sm border-b border-gray-800 pb-2 flex items-center gap-2">
                                                    <Bot size={16} className="text-taskdun-cyan" /> Identidade do Bot
                                                </h4>

                                                <div className="bg-black/30 p-3 rounded border border-gray-800">
                                                    <p className="text-gray-500 font-bold uppercase text-[10px] mb-1">Nome</p>
                                                    <p className="text-white font-mono">{getBotName()}</p>
                                                </div>

                                                <div className="bg-black/30 p-3 rounded border border-gray-800">
                                                    <p className="text-gray-500 font-bold uppercase text-[10px] mb-1">Empresa</p>
                                                    <p className="text-white font-mono">{getBotCompany()}</p>
                                                </div>

                                                <div className="bg-black/30 p-3 rounded border border-gray-800">
                                                    <p className="text-gray-500 font-bold uppercase text-[10px] mb-1">Link de teste</p>
                                                    <p className="text-xs text-gray-300 break-all">{typebotViewerUrl || 'N/A'}</p>
                                                </div>

                                                <div className="bg-black/30 p-3 rounded border border-gray-800 space-y-3">
                                                    <p className="text-gray-500 font-bold uppercase text-[10px]">Avatar do chatbot</p>
                                                    <div className="space-y-2">
                                                        <label className="text-[11px] text-gray-400">URL da imagem</label>
                                                        <input
                                                            type="url"
                                                            value={typebotAvatarUrl}
                                                            onChange={(e) => setTypebotAvatarUrl(e.target.value)}
                                                            placeholder="https://storage.taskdun.com.br/.../avatar.png"
                                                            className="w-full bg-black border border-gray-700 text-gray-200 text-xs rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-taskdun-cyan/40"
                                                        />
                                                    </div>

                                                    <input
                                                        ref={typebotAvatarInputRef}
                                                        type="file"
                                                        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                                                        className="hidden"
                                                        onChange={handleTypebotAvatarFileChange}
                                                    />
                                                    <button
                                                        onClick={handlePickTypebotAvatarFile}
                                                        disabled={typebotAvatarUploading}
                                                        className="w-full inline-flex items-center justify-center gap-2 bg-gray-800 text-gray-200 text-xs font-bold rounded px-3 py-2 hover:bg-gray-700 transition border border-gray-700 disabled:opacity-70 disabled:cursor-not-allowed"
                                                    >
                                                        {typebotAvatarUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                                        {typebotAvatarUploading ? 'Enviando imagem...' : 'Selecionar imagem do computador'}
                                                    </button>

                                                    <div className="space-y-2">
                                                        <label className="text-[11px] text-gray-400">Nome exibido</label>
                                                        <input
                                                            type="text"
                                                            value={typebotAvatarName}
                                                            onChange={(e) => setTypebotAvatarName(e.target.value)}
                                                            placeholder="Taskbot"
                                                            className="w-full bg-black border border-gray-700 text-gray-200 text-xs rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-taskdun-cyan/40"
                                                        />
                                                    </div>

                                                    {typebotAvatarUrl ? (
                                                        <div className="flex items-center gap-3 rounded border border-gray-700 bg-black/50 p-2">
                                                            <img
                                                                src={typebotAvatarUrl}
                                                                alt="Prévia avatar"
                                                                className="w-10 h-10 rounded-full object-cover border border-gray-600"
                                                                onError={(e) => {
                                                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                                                }}
                                                            />
                                                            <div className="text-[11px] text-gray-400 truncate">
                                                                Prévia do avatar
                                                            </div>
                                                        </div>
                                                    ) : null}

                                                    {typebotThemeMessage ? (
                                                        <div
                                                            className={`text-[11px] rounded px-2 py-1 border ${
                                                                typebotThemeMessage.type === 'success'
                                                                    ? 'text-green-300 border-green-700/40 bg-green-900/20'
                                                                    : 'text-red-300 border-red-700/40 bg-red-900/20'
                                                            }`}
                                                        >
                                                            {typebotThemeMessage.text}
                                                        </div>
                                                    ) : null}

                                                    <button
                                                        onClick={handleSaveTypebotAvatar}
                                                        disabled={typebotThemeSaving || typebotThemeLoading || typebotAvatarUploading}
                                                        className="w-full inline-flex items-center justify-center gap-2 bg-taskdun-cyan text-black text-xs font-bold rounded px-3 py-2 hover:bg-cyan-400 transition disabled:opacity-70 disabled:cursor-not-allowed"
                                                    >
                                                        {typebotThemeSaving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                                        {typebotThemeSaving ? 'Salvando avatar...' : 'Aplicar avatar no Taskbot'}
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Avatar Customization */}
                                        {!isTypebot && (
                                        <div className="flex flex-col items-center">
                                            <div className="relative group cursor-pointer" onClick={handleAvatarChange}>
                                                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-taskdun-cyan/30 shadow-neon-cyan relative z-10 transition-transform group-hover:scale-105">
                                                    <img src={botAvatar} alt="Bot Avatar" className="w-full h-full object-cover" />
                                                </div>
                                                <div className="absolute inset-0 bg-black/50 rounded-full z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Camera className="text-white w-8 h-8" />
                                                </div>
                                                <div className="absolute bottom-0 right-0 z-30 bg-taskdun-cyan p-2 rounded-full text-black shadow-lg">
                                                    <Upload size={14} />
                                                </div>
                                            </div>
                                            <p className="text-gray-500 text-[10px] mt-3 uppercase tracking-wider font-bold">Clique para alterar Avatar</p>
                                        </div>
                                        )}

                                        <div className="space-y-4">
                                            <h4 className="text-white font-bold text-sm border-b border-gray-800 pb-2 flex items-center gap-2">
                                                <Bot size={16} className="text-taskdun-cyan" /> Identidade do Agente
                                            </h4>
                                            <div className="space-y-4 text-sm">
                                                <div className="bg-black/30 p-3 rounded border border-gray-800">
                                                    <p className="text-gray-500 font-bold uppercase text-[10px] mb-1">Nome de Exibição</p>
                                                    <p className="text-white font-mono">{getBotName()}</p>
                                                </div>
                                                <div className="bg-black/30 p-3 rounded border border-gray-800">
                                                    <p className="text-gray-500 font-bold uppercase text-[10px] mb-1">Cargo / Função</p>
                                                    <p className="text-white font-mono">{chatbotData?.data?.chatbot_config?.cargo || 'Concierge Digital'}</p>
                                                </div>
                                                {/* Personalidade & Tom de Voz removido no MVP (não exibir) */}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {botTab === 'install' && (
                                    <div className="space-y-6 animate-in fade-in h-full flex flex-col">
                                        {isTypebot ? (
                                            <>
                                                <div className="text-center py-6">
                                                    <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/30">
                                                        <Zap className="text-green-400 w-8 h-8" />
                                                    </div>
                                                    <h4 className="text-white font-bold">Instalar Taskbot</h4>
                                                    <p className="text-xs text-gray-500 mt-2">
                                                        Copie o snippet abaixo e insira no <code className="bg-gray-800 px-1 rounded text-white">&lt;body&gt;</code> do site do cliente.
                                                    </p>
                                                </div>

                                                {!typebotPublicId ? (
                                                    <div className="bg-red-900/10 border border-red-700/30 p-4 rounded text-xs text-red-300">
                                                        Este bot ainda não está publicado (publicId ausente). Rode a orquestração novamente para gerar o link de teste e os snippets.
                                                    </div>
                                                ) : (
                                                    <>
                                                        {/* Bubble (padrão) */}
                                                        <div className="bg-black border border-gray-700 rounded-lg overflow-hidden relative group">
                                                            <div className="absolute top-0 left-0 w-1 h-full bg-green-500"></div>
                                                            <div className="bg-gray-900 p-2 border-b border-gray-800 flex justify-between items-center">
                                                                <div className="flex items-center gap-2">
                                                                    <Shield className="w-3 h-3 text-green-500" />
                                                                    <span className="text-[10px] text-gray-400 font-mono">install_bubble.js</span>
                                                                </div>
                                                                <button
                                                                    onClick={() => handleCopy(
                                                                        `<!-- Taskdun Taskbot - Bubble -->\n<script type=\"module\">\n  import Typebot from \"https://cdn.jsdelivr.net/npm/@typebot.io/js@0/dist/web.js\";\n\n  Typebot.initBubble({\n    typebot: \"${typebotPublicId}\",\n    apiHost: \"${typebotApiHost}\",\n    // theme: { button: { backgroundColor: \"#03bffe\", iconColor: \"#000\" } },\n  });\n</script>`,
                                                                        999
                                                                    )}
                                                                    className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]"
                                                                >
                                                                    <Copy size={12} /> COPIAR
                                                                </button>
                                                            </div>
                                                            <div className="p-4 overflow-x-auto relative">
                                                                <pre className="font-mono text-[10px] text-green-400 whitespace-pre-wrap leading-relaxed">
                                                                    {`<!-- Taskdun Taskbot - Bubble -->
<script type="module">
  import Typebot from "https://cdn.jsdelivr.net/npm/@typebot.io/js@0/dist/web.js";

  Typebot.initBubble({
    typebot: "${typebotPublicId}",
    apiHost: "${typebotApiHost}",
    // theme: { button: { backgroundColor: "#03bffe", iconColor: "#000" } },
  });
</script>`}
                                                                </pre>
                                                            </div>
                                                        </div>

                                                        {/* Alternativa: Iframe (fallback) */}
                                                        <div className="bg-black border border-gray-800 rounded-lg overflow-hidden relative group">
                                                            <div className="bg-gray-900 p-2 border-b border-gray-800 flex justify-between items-center">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-[10px] text-gray-400 font-mono">install_iframe.html (alternativo)</span>
                                                                </div>
                                                                <button
                                                                    onClick={() => handleCopy(
                                                                        `<!-- Taskdun Taskbot - Iframe -->\n<iframe\n  src=\"${typebotViewerUrl}\"\n  style=\"width: 100%; height: 640px; border: 0; border-radius: 16px; overflow: hidden;\"\n  allow=\"camera; microphone\"\n  title=\"Taskbot\"\n></iframe>`,
                                                                        999
                                                                    )}
                                                                    className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]"
                                                                >
                                                                    <Copy size={12} /> COPIAR
                                                                </button>
                                                            </div>
                                                            <div className="p-4 overflow-x-auto relative">
                                                                <pre className="font-mono text-[10px] text-gray-400 whitespace-pre-wrap leading-relaxed">
                                                                    {`<!-- Taskdun Taskbot - Iframe -->
<iframe
  src="${typebotViewerUrl}"
  style="width: 100%; height: 640px; border: 0; border-radius: 16px; overflow: hidden;"
  allow="camera; microphone"
  title="Taskbot"
></iframe>`}
                                                                </pre>
                                                            </div>
                                                        </div>
                                                    </>
                                                )}

                                            </>
                                        ) : (
                                        isGeneratingKey ? (
                                            <div className="flex-1 flex flex-col items-center justify-center">
                                                <Loader2 className="w-12 h-12 text-taskdun-cyan animate-spin mb-4" />
                                                <h4 className="text-white font-bold animate-pulse">Autenticando na Azure...</h4>
                                                <p className="text-xs text-gray-500 mt-2">Gerando credenciais seguras para {getBotCompany()}</p>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="text-center py-6">
                                                    <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/30">
                                                        <Zap className="text-green-400 w-8 h-8" />
                                                    </div>
                                                    <h4 className="text-white font-bold">Pronto para Instalação</h4>
                                                    <p className="text-xs text-gray-500 mt-2">Copie o snippet abaixo e insira no <code className="bg-gray-800 px-1 rounded text-white">&lt;body&gt;</code> do site do cliente.</p>
                                                </div>

                                                <div className="bg-black border border-gray-700 rounded-lg overflow-hidden relative group">
                                                    <div className="absolute top-0 left-0 w-1 h-full bg-green-500"></div>
                                                    <div className="bg-gray-900 p-2 border-b border-gray-800 flex justify-between items-center">
                                                        <div className="flex items-center gap-2">
                                                            <Shield className="w-3 h-3 text-green-500" />
                                                            <span className="text-[10px] text-gray-400 font-mono">install_script.js</span>
                                                        </div>
                                                        <button
                                                            onClick={() => handleCopy(`<!-- Taskdun Intelligence Module -->\n<script>\n  (function() {\n    window.TaskdunBot = {\n      assistantId: \"${chatbotData?.metadata?.azure_deployment?.assistant_id || ''}\",\n      theme: \"#03bffe\",\n      company: \"${chatbotData?.data?.chatbot_config?.empresa || 'Cliente'}\",\n      environment: \"production\",\n      apiBaseUrl: \"${API_URL.replace(/\/api\/?$/, '')}\"\n    };\n    var d = document, s = d.createElement('script');\n    s.src = \"${API_URL.replace(/\/api\/?$/, '')}/widget/v1/loader.js\";\n    s.async = true;\n    d.body.appendChild(s);\n  })();\n</script>`, 999)}
                                                            className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]"
                                                        >
                                                            <Copy size={12} /> COPIAR
                                                        </button>
                                                    </div>
                                                    <div className="p-4 overflow-x-auto relative">
                                                        <pre className="font-mono text-[10px] text-green-400 whitespace-pre-wrap leading-relaxed">
                                                            {`<!-- Taskdun Intelligence Module -->
<script>
  (function() {
    window.TaskdunBot = {
      assistantId: "${chatbotData?.metadata?.azure_deployment?.assistant_id || ''}",
      theme: "#03bffe",
      company: "${getBotCompany()}",
      environment: "production",
      apiBaseUrl: "${API_URL.replace(/\/api\/?$/, '')}"
    };
    var d = document, s = d.createElement('script');
    s.src = "${API_URL.replace(/\/api\/?$/, '')}/widget/v1/loader.js";
    s.async = true;
    d.body.appendChild(s);
  })();
</script>`}
                                                        </pre>
                                                    </div>
                                                </div>

                                                <div className="bg-blue-900/10 border border-blue-700/30 p-4 rounded text-xs text-blue-400 flex gap-3">
                                                    <Lock className="flex-shrink-0 w-5 h-5" />
                                                    <div>
                                                        <p className="font-bold mb-1 text-blue-300">Arquitetura Segura</p>
                                                        O snippet carrega apenas a interface (UI). Todo o processamento de linguagem natural (LLM) ocorre nos servidores da Azure, garantindo que o System Prompt permaneça oculto.
                                                    </div>
                                                </div>
                                            </>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </Modal>

            <Modal
                isOpen={isAnalyticsModalOpen}
                onClose={() => setIsAnalyticsModalOpen(false)}
                title="Task Analytics"
                maxWidth="max-w-6xl"
            >
                <div className="bg-taskdun-dark p-6 space-y-6">
                    <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-6">
                        <aside className="space-y-4">
                            <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Score de prontidão</p>
                                <div className="flex items-end gap-2">
                                    <span className="text-4xl text-white font-modular">{readinessScore}%</span>
                                    <span className="text-xs text-gray-500 mb-1">launch readiness</span>
                                </div>
                                <p className="mt-3 text-xs text-gray-400">
                                    Checklist pré-lançamento alinhado com P.E.N.S.E., ativos de mídia e conexão Meta.
                                </p>
                            </div>

                            <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                <div className="flex items-center justify-between gap-3 mb-3">
                                    <p className="text-[10px] text-gray-500 font-bold uppercase">Checklist operacional</p>
                                    <span className="text-xs text-taskdun-cyan font-bold">
                                        {analyticsChecklist.filter((item) => item.ready).length}/{analyticsChecklist.length}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    {analyticsChecklist.map((item) => (
                                        <div
                                            key={item.label}
                                            className={`rounded border px-3 py-2 text-xs flex items-center justify-between gap-3 ${item.ready
                                                ? 'border-green-500/20 bg-green-500/10 text-green-300'
                                                : 'border-amber-500/20 bg-amber-500/10 text-amber-300'
                                                }`}
                                        >
                                            <span>{item.label}</span>
                                            {item.ready ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-xl border border-gray-800 bg-black/50 p-4 space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                    <p className="text-[10px] text-gray-500 font-bold uppercase">Sync de insights</p>
                                    {clientRecord?.meta_analytics?.last_sync_at ? (
                                        <span className="text-[10px] text-gray-500">
                                            {new Date(clientRecord.meta_analytics.last_sync_at).toLocaleString('pt-BR')}
                                        </span>
                                    ) : null}
                                </div>

                                {campaignStatus === 'lancada' ? (
                                    <button
                                        onClick={() => void handleSyncAnalytics()}
                                        disabled={isSyncingAnalytics}
                                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {isSyncingAnalytics ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                                        {isSyncingAnalytics ? 'Sincronizando...' : 'Sincronizar dados da Meta'}
                                    </button>
                                ) : (
                                    <div className="rounded border border-gray-800 bg-black/60 px-3 py-3 text-xs text-gray-400">
                                        O modo pós-lançamento libera KPIs e diagnósticos assim que a campanha for publicada na Meta.
                                    </div>
                                )}
                            </div>
                        </aside>

                        <div className="space-y-4">
                            {campaignStatus !== 'lancada' ? (
                                <>
                                    <div className="rounded-xl border border-gray-800 bg-black/50 p-5">
                                        <div className="flex items-center gap-3 mb-3">
                                            <BarChart size={18} className="text-taskdun-cyan" />
                                            <h3 className="text-white font-bold uppercase tracking-wider">Análise pré-lançamento</h3>
                                        </div>
                                        <p className="text-sm text-gray-300 leading-relaxed">
                                            O `Task Analytics` já consegue medir prontidão estratégica antes do launch. Ele cruza
                                            P.E.N.S.E., criativos selecionados, landing page, chatbot, orçamento e integração Meta
                                            para apontar o que ainda falta antes da publicação.
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Alertas principais</p>
                                            {readinessAlerts.length > 0 ? (
                                                <div className="space-y-2">
                                                    {readinessAlerts.map((alert) => (
                                                        <div key={alert} className="rounded border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                                                            {alert}
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-sm text-green-300">Nenhuma pendência crítica. O pacote está pronto para o preview do launcher.</p>
                                            )}
                                        </div>

                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Próxima ação</p>
                                            <p className="text-sm text-gray-300 leading-relaxed">
                                                Aprove a campanha para habilitar o launcher. Depois disso, gere o preview determinístico
                                                e confirme a publicação somente quando conta, página, Instagram, LP e criativos estiverem consistentes.
                                            </p>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    {analyticsError ? (
                                        <div className="rounded border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                                            {analyticsError}
                                        </div>
                                    ) : null}

                                    <div className="rounded-xl border border-gray-800 bg-black/50 p-5">
                                        <div className="flex items-center justify-between gap-4 mb-3">
                                            <div>
                                                <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">Resumo executivo</p>
                                                <h3 className="text-white font-bold uppercase tracking-wider">Leitura acionável da campanha</h3>
                                            </div>
                                            <span className="text-[10px] text-gray-500 uppercase">
                                                {analyticsSummary?.source || 'analytics'}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-300 leading-relaxed">
                                            {analyticsSummary?.executive_summary || 'Sincronize os dados da Meta para gerar um resumo executivo da campanha.'}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Investimento</p>
                                            <p className="text-xl text-white font-bold">R$ {Number(analyticsReport?.totals?.overall?.spend || 0).toFixed(2)}</p>
                                        </div>
                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Leads</p>
                                            <p className="text-xl text-white font-bold">{Number(analyticsReport?.totals?.overall?.leads || 0).toFixed(0)}</p>
                                        </div>
                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">CTR</p>
                                            <p className="text-xl text-white font-bold">{Number(analyticsReport?.totals?.overall?.ctr || 0).toFixed(2)}%</p>
                                        </div>
                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">CPL</p>
                                            <p className="text-xl text-white font-bold">
                                                {analyticsReport?.totals?.overall?.cpl !== null && analyticsReport?.totals?.overall?.cpl !== undefined
                                                    ? `R$ ${Number(analyticsReport.totals.overall.cpl).toFixed(2)}`
                                                    : 'N/A'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-3">Diagnósticos determinísticos</p>
                                            {Array.isArray(analyticsReport?.diagnostics) && analyticsReport.diagnostics.length > 0 ? (
                                                <div className="space-y-2">
                                                    {analyticsReport.diagnostics.slice(0, 6).map((diagnostic: any, index: number) => (
                                                        <div
                                                            key={`${diagnostic.code || 'diagnostic'}-${index}`}
                                                            className={`rounded border px-3 py-3 text-xs ${diagnostic.severity === 'critical'
                                                                ? 'border-red-500/20 bg-red-500/10 text-red-200'
                                                                : diagnostic.severity === 'warning'
                                                                    ? 'border-amber-500/20 bg-amber-500/10 text-amber-200'
                                                                    : 'border-cyan-500/20 bg-cyan-500/10 text-cyan-100'
                                                                }`}
                                                        >
                                                            <p className="font-bold uppercase tracking-wide mb-1">
                                                                {diagnostic.campaign_name || diagnostic.code || 'Diagnóstico'}
                                                            </p>
                                                            <p>{diagnostic.message}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-sm text-gray-400">Nenhum diagnóstico ainda. Sincronize os insights para preencher esta camada.</p>
                                            )}
                                        </div>

                                        <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-3">Recomendações e próximos testes</p>
                                            <div className="space-y-2">
                                                {(Array.isArray(analyticsSummary?.recommended_actions) && analyticsSummary.recommended_actions.length > 0
                                                    ? analyticsSummary.recommended_actions
                                                    : analyticsReport?.recommendations || []
                                                ).slice(0, 5).map((recommendation: any, index: number) => (
                                                    <div key={`recommendation-${index}`} className="rounded border border-gray-800 bg-black/60 px-3 py-3 text-xs text-gray-200">
                                                        <p className="font-bold uppercase tracking-wide mb-1">
                                                            {recommendation.priority || recommendation.action || 'Recomendação'}
                                                        </p>
                                                        <p>{recommendation.action || recommendation.message || 'Sem descrição adicional.'}</p>
                                                        {recommendation.why ? <p className="mt-2 text-gray-500">{recommendation.why}</p> : null}
                                                    </div>
                                                ))}

                                                {Array.isArray(analyticsSummary?.test_hypotheses) && analyticsSummary.test_hypotheses.length > 0 ? (
                                                    <div className="rounded border border-taskdun-cyan/20 bg-taskdun-cyan/10 px-3 py-3 text-xs text-cyan-100">
                                                        <p className="font-bold uppercase tracking-wide mb-2">Hipóteses sugeridas</p>
                                                        <div className="space-y-1">
                                                            {analyticsSummary.test_hypotheses.slice(0, 4).map((hypothesis: string) => (
                                                                <p key={hypothesis}>{hypothesis}</p>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </Modal>

            <Modal
                isOpen={isLaunchModalOpen}
                onClose={() => setIsLaunchModalOpen(false)}
                title="Launcher Meta"
                maxWidth="max-w-5xl"
            >
                <div className="bg-taskdun-dark p-6 space-y-6">
                    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-6">
                        <div className="space-y-5">
                            <div className="rounded-xl border border-gray-800 bg-black/40 p-4">
                                <div className="flex items-center justify-between gap-4 mb-3">
                                    <div>
                                        <h3 className="text-white font-bold uppercase tracking-wider">Conexão Meta</h3>
                                        <p className="text-xs text-gray-500 mt-1">Conecte a conta ou confirme a integração existente antes do launch.</p>
                                    </div>
                                    <span className={`text-xs font-bold uppercase tracking-wider ${isMetaConnected ? 'text-green-400' : 'text-amber-300'}`}>
                                        {isMetaConnected ? 'Conectada' : 'Pendente'}
                                    </span>
                                </div>

                                {!isMetaConnected ? (
                                    <div className="space-y-3">
                                        <textarea
                                            value={launchForm.accessToken}
                                            onChange={(e) => setLaunchForm((prev) => ({ ...prev, accessToken: e.target.value }))}
                                            placeholder="Cole aqui o access token da Meta"
                                            className="w-full min-h-[110px] bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                        />
                                        <input
                                            value={launchForm.adAccountId}
                                            onChange={(e) => setLaunchForm((prev) => ({ ...prev, adAccountId: e.target.value }))}
                                            placeholder="Ad Account ID (ex: 123456789)"
                                            className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                        />
                                        <button
                                            onClick={() => void handleConnectMeta()}
                                            disabled={isConnectingMeta}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                        >
                                            {isConnectingMeta ? <Loader2 size={14} className="animate-spin" /> : <Shield size={14} />}
                                            {isConnectingMeta ? 'Conectando...' : 'Conectar Meta'}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                        <div className="rounded border border-gray-800 bg-black/50 p-3">
                                            <p className="text-gray-500 uppercase font-bold text-[10px] mb-1">Conta conectada</p>
                                            <p className="text-white">{metaConnection?.ad_account_id || 'N/A'}</p>
                                        </div>
                                        <div className="rounded border border-gray-800 bg-black/50 p-3">
                                            <p className="text-gray-500 uppercase font-bold text-[10px] mb-1">Usuário Meta</p>
                                            <p className="text-white">{metaConnection?.meta_user_name || 'N/A'}</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="rounded-xl border border-gray-800 bg-black/40 p-4 space-y-4">
                                <div>
                                    <h3 className="text-white font-bold uppercase tracking-wider">Configuração do launch</h3>
                                    <p className="text-xs text-gray-500 mt-1">Preview determinístico antes da publicação.</p>
                                </div>

                                {metaAdAccounts.length > 0 ? (
                                    <div>
                                        <label className="block text-[10px] text-gray-500 font-bold uppercase mb-1">Ad Account</label>
                                        <select
                                            value={launchForm.adAccountId}
                                            onChange={(e) => setLaunchForm((prev) => ({ ...prev, adAccountId: e.target.value }))}
                                            className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                        >
                                            <option value="">Selecione uma conta</option>
                                            {metaAdAccounts.map((account: any) => (
                                                <option key={account.id} value={String(account.id || '').replace(/^act_/i, '')}>
                                                    {account.name || account.id}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ) : null}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <input
                                        value={launchForm.pageId}
                                        onChange={(e) => setLaunchForm((prev) => ({ ...prev, pageId: e.target.value }))}
                                        placeholder="Facebook Page ID"
                                        className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                    />
                                    <input
                                        value={launchForm.instagramActorId}
                                        onChange={(e) => setLaunchForm((prev) => ({ ...prev, instagramActorId: e.target.value }))}
                                        placeholder="Instagram Actor ID"
                                        className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                    />
                                    <input
                                        value={launchForm.dailyBudget}
                                        onChange={(e) => setLaunchForm((prev) => ({ ...prev, dailyBudget: e.target.value }))}
                                        placeholder="Orçamento diário"
                                        className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                    />
                                    <select
                                        value={launchForm.launchStatus}
                                        onChange={(e) => setLaunchForm((prev) => ({ ...prev, launchStatus: e.target.value }))}
                                        className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                    >
                                        <option value="PAUSED">PAUSED</option>
                                        <option value="ACTIVE">ACTIVE</option>
                                    </select>
                                </div>

                                <input
                                    value={launchForm.landingUrl || resolvedLandingUrl}
                                    onChange={(e) => setLaunchForm((prev) => ({ ...prev, landingUrl: e.target.value }))}
                                    placeholder="Landing page usada"
                                    className="w-full bg-black/60 border border-gray-700 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-taskdun-cyan"
                                />
                            </div>

                            <div className="rounded-xl border border-gray-800 bg-black/40 p-4">
                                <div className="flex items-center justify-between gap-4 mb-3">
                                    <div>
                                        <h3 className="text-white font-bold uppercase tracking-wider">Criativos do launch</h3>
                                        <p className="text-xs text-gray-500 mt-1">Selecione de 1 a 4 criativos na aba de anúncios.</p>
                                    </div>
                                    <span className="text-xs text-taskdun-cyan font-bold">{selectedCampaignCards.length}/4</span>
                                </div>

                                <div className="space-y-2">
                                    {selectedCampaignCards.length > 0 ? selectedCampaignCards.map((campaign) => (
                                        <div key={campaign.id} className="rounded border border-gray-800 bg-black/50 p-3 flex items-center gap-3">
                                            <img src={campaign.image} alt={campaign.title} className="w-16 h-16 rounded object-cover border border-gray-800" />
                                            <div className="min-w-0">
                                                <p className="text-white text-sm font-bold truncate">{campaign.title}</p>
                                                <p className="text-gray-400 text-xs truncate">{campaign.stage}</p>
                                            </div>
                                        </div>
                                    )) : (
                                        <p className="text-sm text-amber-300">Nenhum criativo selecionado ainda. Escolha pelo menos um para gerar o preview.</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        <aside className="space-y-4">
                            <div className="rounded-xl border border-gray-800 bg-black/50 p-4">
                                <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Prontidão do launch</p>
                                <div className="flex items-end gap-2">
                                    <span className="text-3xl text-white font-modular">{readinessScore}%</span>
                                    <span className="text-xs text-gray-500 mb-1">score estratégico</span>
                                </div>
                                {readinessAlerts.length > 0 ? (
                                    <ul className="mt-3 space-y-2">
                                        {readinessAlerts.slice(0, 5).map((alert) => (
                                            <li key={alert} className="text-xs text-amber-300 border border-amber-500/20 bg-amber-500/10 rounded px-3 py-2">
                                                {alert}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-3 text-xs text-green-300">Tudo pronto para o preview final do launcher.</p>
                                )}
                            </div>

                            <div className="rounded-xl border border-gray-800 bg-black/50 p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-gray-500 font-bold uppercase">Preview determinístico</p>
                                    {launchPreview?.meta?.ready ? <span className="text-[10px] text-green-400 font-bold uppercase">Pronto</span> : null}
                                </div>

                                {launchPreview ? (
                                    <div className="space-y-3 text-xs">
                                        <div className="rounded border border-gray-800 bg-black/60 p-3">
                                            <p className="text-gray-500 uppercase font-bold text-[10px] mb-1">Objetivo</p>
                                            <p className="text-white">{launchPreview?.meta?.objective?.raw || launchPreview?.payload?.campaign?.objective || 'N/A'}</p>
                                        </div>
                                        <div className="rounded border border-gray-800 bg-black/60 p-3">
                                            <p className="text-gray-500 uppercase font-bold text-[10px] mb-1">Orçamento</p>
                                            <p className="text-white">{launchPreview?.meta?.dailyBudgetHuman || 'N/A'}</p>
                                        </div>
                                        <div className="rounded border border-gray-800 bg-black/60 p-3">
                                            <p className="text-gray-500 uppercase font-bold text-[10px] mb-1">Landing</p>
                                            <p className="text-white break-all">{launchPreview?.meta?.landingUrl || 'N/A'}</p>
                                        </div>
                                        {Array.isArray(launchPreview?.meta?.missingForLaunch) && launchPreview.meta.missingForLaunch.length > 0 ? (
                                            <div className="rounded border border-red-500/20 bg-red-500/10 p-3">
                                                <p className="text-red-300 text-[11px] font-bold uppercase mb-1">Pendências</p>
                                                <p className="text-red-200 text-xs">{launchPreview.meta.missingForLaunch.join(', ')}</p>
                                            </div>
                                        ) : null}
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-400">Gere o preview para revisar o payload final antes da publicação.</p>
                                )}

                                <div className="flex flex-col gap-2 pt-2">
                                    <button
                                        onClick={() => void handleGenerateLaunchPreview()}
                                        disabled={isPreviewingLaunch || selectedCampaignCards.length === 0}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-taskdun-cyan text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {isPreviewingLaunch ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                                        {isPreviewingLaunch ? 'Gerando preview...' : 'Gerar preview'}
                                    </button>
                                    <button
                                        onClick={() => void handleLaunchCampaignNow()}
                                        disabled={isLaunchingCampaign || !launchPreview?.meta?.ready || campaignStatus !== 'aprovada'}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-taskdun-orange text-black text-xs font-bold uppercase tracking-wider hover:brightness-110 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {isLaunchingCampaign ? <Loader2 size={14} className="animate-spin" /> : <Rocket size={14} />}
                                        {isLaunchingCampaign ? 'Lançando...' : 'Confirmar e lançar'}
                                    </button>
                                </div>
                            </div>
                        </aside>
                    </div>
                </div>
            </Modal>

            {/* Dev Modal */}
            {
                isDevModalOpen && (
                    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
                        <div className="bg-taskdun-darker border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl relative overflow-hidden p-8 flex flex-col items-center text-center">

                            {/* Background Grid */}
                            <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none"></div>

                            <div className="w-20 h-20 bg-taskdun-orange/20 rounded-full flex items-center justify-center mb-6 shadow-neon-orange relative">
                                <Construction className="w-10 h-10 text-taskdun-orange" />
                                <div className="absolute inset-0 border-2 border-taskdun-orange rounded-full animate-ping opacity-20"></div>
                            </div>

                            <h2 className="text-2xl font-modular text-white uppercase tracking-widest mb-2">EM DESENVOLVIMENTO</h2>
                            <p className="text-gray-400 text-sm mb-6">
                                O módulo <span className="text-taskdun-cyan font-bold">{devModuleName}</span> está sendo forjado pela nossa equipe de engenharia.
                            </p>

                            {/* Progress Bar Simulation */}
                            <div className="w-full bg-gray-800 rounded-full h-2 mb-2 overflow-hidden">
                                <div className="bg-taskdun-cyan h-2 rounded-full w-2/3 shadow-[0_0_10px_#03bffe]"></div>
                            </div>
                            <div className="w-full flex justify-between text-[10px] text-gray-500 mb-8 font-mono">
                                <span>COMPILANDO...</span>
                                <span>65%</span>
                            </div>

                            <button
                                onClick={() => setIsDevModalOpen(false)}
                                className="bg-white hover:bg-gray-200 text-black font-bold py-3 px-8 rounded-full flex items-center gap-2 transition-transform hover:scale-105"
                            >
                                ENTENDIDO <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                )
            }

        </div >
    );
};

export default Taskmedia;
