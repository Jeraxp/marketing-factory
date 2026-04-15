import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectMongoDB } from './config/mongodb.js';
// import checkChromaDB from '../check-chroma.js';
import dunnerRoutes from './routes/dunner.routes.js';
import taskelangeloRoutes from './routes/taskelangelo.routes.js';
// import fluxenRoutes from './routes/fluxen.routes.js';
import orchestratorRoutes from './routes/orchestrator.routes.js';
import authRoutes from './routes/auth.routes.js'; // 🔐 Auth N2
import clientRoutes from './routes/client.routes.js'; // 👥 Clients Wrapper
import storageRoutes from './routes/storage.routes.js'; // 💾 Storage Service
import mockOutputsRoutes from './routes/mock-outputs.routes.js';
import filesRoutes from './routes/files.routes.js';
import chatRoutes from './routes/chat.routes.js';
import widgetRoutes from './routes/widget.routes.js';
import billingRoutes from './routes/billing.routes.js';
import tasktalkRoutes from './routes/tasktalk.routes.js';
import typebotThemeRoutes from './routes/typebot-theme.routes.js'; // 🎨 Typebot Theme Manager
import tailaCCMRoutes from './routes/taila.routes.js'; // 🤖 TAILA CCM - Concierge de Mentes Criativas (Site)
import tailaClientRoutes from './routes/taila-client.routes.js'; // 🤖 TAILA CCM - Client Version (App)
import healthRoutes from './routes/health.routes.js';
import supportRoutes from './routes/support.routes.js';
import leadsRoutes from './routes/leads.routes.js';
import pagesRoutes from './routes/pages.routes.js';
import metaRoutes from './routes/meta.routes.js';
import {
    resolveLatestTaskPageByDomain,
    setTaskPageHtmlSecurityHeaders
} from './services/pages.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
// Optional override file for Taila-specific settings (safe if file does not exist)
dotenv.config({ path: path.resolve(process.cwd(), '.env.taila'), override: true });

process.on('uncaughtException', (err) => {
    console.error('❌ CRITICAL ERROR (Uncaught Exception):', err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ CRITICAL ERROR (Unhandled Rejection):', reason);
});

const app = express();
const PORT = process.env.PORT || 3000;

const extraCorsOrigins = (process.env.EXTRA_CORS_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

const allowedOrigins = new Set([
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:5173',
    'https://taskdun.com.br',
    'https://www.taskdun.com.br',
    'https://marketing.taskdun.com.br',
    'https://app.taskdun.com.br',
    ...extraCorsOrigins
]);

const isTaskdunSubdomain = (origin) =>
    /^https?:\/\/([a-z0-9-]+\.)*taskdun\.com\.br$/i.test(String(origin || ''));

const corsOptions = {
    origin: (origin, callback) => {
        if (!origin) return callback(null, true); // allow server-to-server/curl
        if (allowedOrigins.has(origin) || isTaskdunSubdomain(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`CORS blocked: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    maxAge: 86400
};

app.use(cors(corsOptions));
// Express 5 + path-to-regexp: '*' gera erro. Use regex para preflight global.
app.options(/.*/, cors(corsOptions));
// ✅ Aumentar limite para aceitar imagens base64 (50MB)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rotas individuais dos agentes
app.use('/api/dunner', dunnerRoutes);
app.use('/api/taskelangelo', taskelangeloRoutes);
// app.use('/api/fluxen', fluxenRoutes);
app.use('/api/taila', tailaCCMRoutes); // 🤖 TAILA CCM - Concierge de Mentes Criativas (Site)
app.use('/api/taila/client', tailaClientRoutes); // 🤖 TAILA CCM - Client Version (App, autenticado)

// ✅ Rota de autenticação (N2 Taskdunners)
// ✅ Rota de autenticação (N2 Taskdunners)

// ...

// ✅ Rota de autenticação (N2 Taskdunners)
app.use('/api/auth', authRoutes);

// ✅ Rota de Clientes (Compatibilidade Frontend)
app.use('/api/client', clientRoutes);

// ✅ Rota de persistência de dados (LGPD compliant)


// Rota de orquestração (master)
app.use('/api/alcateia', orchestratorRoutes);

// ✅ Rota de persistência de dados (LGPD compliant)
app.use('/api/storage', storageRoutes);

// 🧪 Rota mock para testes de embedding
app.use('/api/mock', mockOutputsRoutes);
app.use('/api/files', filesRoutes);
app.use('/api/chat', chatRoutes); // 💬 Chat Widget (OpenAI Assistants)
app.use('/widget/v1', widgetRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/tasktalk', tasktalkRoutes);
app.use('/api/typebot', typebotThemeRoutes); // Theme & Presets API
app.use('/api/health', healthRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/meta', metaRoutes);

// 🎨 Servir imagens geradas (Kontext Flux 2 Pro)
app.use('/api/images', express.static(path.join(__dirname, '..', 'data', 'generated-images')));
// 🌐 Rotas dinâmicas de páginas (latest por cliente e resolução por domínio)
app.use('/api/pages', pagesRoutes);
// 🌐 Servir páginas geradas (Task Pages / Landing Pages)
const generatedPagesDir = path.join(__dirname, '..', 'data', 'generated-pages');
app.use('/api/pages', express.static(generatedPagesDir, {
    dotfiles: 'deny',
    index: false,
    fallthrough: false,
    setHeaders: (res, filePath) => setTaskPageHtmlSecurityHeaders(res, filePath)
}));

// Servir arquivos estáticos do Frontend (React Vite Build)
const frontendDistPath = path.join(__dirname, '..', '..', 'frontend', 'dist'); // Corrige path na VM

const PLATFORM_HOSTS = new Set([
    'taskdun.com.br',
    'www.taskdun.com.br',
    'marketing.taskdun.com.br',
    'app.taskdun.com.br',
    'api.taskdun.com.br',
    'typebot.taskdun.com.br',
    'bot.taskdun.com.br',
    'storage.taskdun.com.br',
    'minio.taskdun.com.br',
    'tasktalk.taskdun.com.br',
    'n8n.taskdun.com.br',
    'wa.taskdun.com.br',
    'localhost',
    '127.0.0.1'
]);

// Domínio customizado do cliente -> entrega automática da latest Task Page no "/"
app.use((req, res, next) => {
    try {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (req.path !== '/' && req.path !== '/index.html') return next();

        const host = String(req.headers.host || '')
            .split(':')[0]
            .trim()
            .toLowerCase();

        if (!host || PLATFORM_HOSTS.has(host) || host.endsWith('.taskdun.com.br')) {
            return next();
        }

        const resolved = resolveLatestTaskPageByDomain(host);
        if (!resolved.success || !resolved.latest?.filePath) {
            return next();
        }

        setTaskPageHtmlSecurityHeaders(res, resolved.latest.filePath);
        return res.sendFile(resolved.latest.filePath);
    } catch {
        return next();
    }
});

app.use(express.static(frontendDistPath));

// API Root Info
app.get('/api', (req, res) => {
    res.json({
        message: 'Taskdun - Alcateia IAHT™ API',
        version: '1.0.0',
        agents: ['Dunner', 'Taskelangelo', 'Nexus SO'],
        orchestration: 'available',
        endpoints: {
            dunner: '/api/dunner/generate-pense',
            taskelangelo: '/api/taskelangelo/generate-tvid',
            alcateia: '/api/alcateia/generate-complete',
            nexus: '/api/nexus/orchestrate',
            'nexus-insights': '/api/nexus/insights',
            'nexus-stats': '/api/nexus/stats',
            'nexus-health': '/api/nexus/health',
            'integrations-health': '/api/health/integrations'
        },
        status: 'online'
    });
});

// SPA Fallback - Redirecionar todas as rotas não-API para index.html
app.use((req, res, next) => {
    // Ignorar requisições de API se não foram tratadas acima
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'Endpoint não encontrado' });
    }
    // Servir index.html para qualquer outra rota (Client-side routing)
    res.sendFile(path.join(frontendDistPath, 'index.html'));
});

app.listen(PORT, async () => {
    console.log(`🚀 Alcateia IAHT™ rodando na porta ${PORT}`);
    console.log(`🐺 Dunner: ONLINE`);
    console.log(`🎨 Taskelangelo: ONLINE`);

    console.log(`⚡ Orquestração: ONLINE`);
    console.log(`💾 Storage (LGPD Compliant): ONLINE`);
    console.log(`📍 Ambiente: ${process.env.NODE_ENV || 'development'}`);

    // 🧠 Auto-inicializar ChromaDB (Memória Permanente TAILA ASI)
    /*
    try {
        await checkChromaDB();
        console.log(`🧠 ChromaDB: ONLINE (Memória Permanente Ativa)`);
    } catch (error) {
        console.error(`❌ ChromaDB: OFFLINE (${error.message})`);
        console.warn(`⚠️ Sistema funcionará sem memória vetorial`);
    }
    */

    // Conectar ao MongoDB
    // Conectar ao MongoDB
    /*
    try {
        await connectMongoDB();
        console.log(`🗄️ MongoDB: ONLINE`);
    } catch (error) {
        console.error(`❌ MongoDB: OFFLINE (${error.message})`);
        console.warn(`⚠️ Sistema funcionará sem persistência MongoDB`);
    }
    */
    console.warn(`⚠️ MongoDB desativado temporariamente para estabilidade do MVP`);

    // HEARTBEAT DEBUG
    setInterval(() => {
        // console.log('💓 Server Heartbeat...');
    }, 5000);
});
