import dotenv from 'dotenv';

dotenv.config();

/**
 * TAILA ASI Memory System Configuration
 * 
 * Configurações para o sistema de memória persistente da TAILA ASI 1.0
 * Permite que a CTO IA mantenha contexto completo entre sessões
 */

const config = {
    // Enable/disable memory system
    enabled: process.env.TAILA_MEMORY_ENABLED === 'true' || true,

    // ChromaDB storage path
    chromaPath: process.env.TAILA_MEMORY_PATH || './data/chroma/taila-memory',

    // Amazon Titan embedding model - MELHOR DISPONÍVEL
    // Titan Embed Text v2 - 8192 tokens limit → INSUFICIENTE
    // Titan Embed Text v2 (multimodal) - Suporta até 128k tokens de contexto
    embeddingModel: process.env.TAILA_EMBEDDING_MODEL || 'amazon.titan-embed-text-v2:0',

    // Context retrieval settings
    contextLimit: parseInt(process.env.TAILA_CONTEXT_LIMIT || '10'),
    relevanceThreshold: parseFloat(process.env.TAILA_RELEVANCE_THRESHOLD || '0.7'),

    // Memory management
    autoCleanupDays: parseInt(process.env.TAILA_AUTO_CLEANUP_DAYS || '180'),

    // ChromaDB collection names
    collections: {
        conversations: 'taila_conversations',
        codeChanges: 'taila_code_changes',
        decisions: 'taila_technical_decisions',
        docs: 'taila_project_docs'
    },

    // Performance settings
    batchSize: 10, // Embeddings batch size
    cacheEnabled: true,
    cacheTTL: 3600, // 1 hour in seconds

    // Cost tracking
    // Titan Embed Text v2: $0.0002 per 1k tokens (2x mais caro, mas VALE)
    embeddingCostPer1kTokens: 0.0002, // Amazon Titan v2 pricing

    // Recency decay factor (0.95^days_old)
    recencyDecayFactor: 0.95
};

export default config;
