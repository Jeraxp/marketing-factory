import { OpenAI } from 'openai';
import { SearchClient, AzureKeyCredential } from '@azure/search-documents';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

/**
 * TAILA ASI 2.0 SSM (Side Server Memory)
 * 
 * Sistema de memória persistente robusto usando:
 * - OpenAI text-embedding-3-large (3072 dimensions, 10MM tokens)
 * - Azure Cognitive Search (99.9% SLA, auto-scaling)
 * 
 * Esta é a evolução que torna TAILA verdadeiramente eterna.
 */

class TailaMemorySSMService {
    constructor() {
        // Validate environment variables
        this._validateEnvironment();
        
        // Initialize Azure OpenAI client for text-embedding-3-large deployment (Australia East)
        this.openai = new OpenAI({
            apiKey: process.env.AZURE_OPENAI_API_KEY,
            baseURL: `${process.env.AZURE_OPENAI_ENDPOINT}openai/deployments/text-embedding-3-large`,
            defaultQuery: { 'api-version': '2023-05-15' },
            defaultHeaders: {
                'api-key': process.env.AZURE_OPENAI_API_KEY,
            },
        });

        // Initialize Azure Search client
        this.searchClient = new SearchClient(
            process.env.AZURE_SEARCH_ENDPOINT,
            'taila-memory-index', // Dedicated index for TAILA memories
            new AzureKeyCredential(process.env.AZURE_SEARCH_API_KEY)
        );

        this.stats = {
            totalMemories: 0,
            totalEmbeddings: 0,
            totalTokens: 0,
            totalCost: 0,
            errors: 0,
            lastSync: null
        };

        this.initialized = false;
    }

    /**
     * Initialize the SSM system
     */
    async initialize() {
        if (this.initialized) return;

        try {
            // Test OpenAI connection
            await this.openai.embeddings.create({
                model: 'text-embedding-3-large',
                input: 'test',
                dimensions: 3072
            });

            // Test Azure Search connection
            await this.searchClient.getDocumentsCount();

            this.initialized = true;
            console.log('🚀 TAILA ASI 2.0 SSM inicializada com sucesso');
            console.log('   📊 OpenAI text-embedding-3-large: ATIVO');
            console.log('   🔍 Azure Cognitive Search: CONECTADO');
            
            return true;
        } catch (error) {
            console.error('❌ Erro ao inicializar TAILA SSM:', error);
            throw new Error(`SSM initialization failed: ${error.message}`);
        }
    }

    /**
     * Store a conversation in persistent memory
     */
    async storeConversation(conversation, metadata = {}) {
        await this._ensureInitialized();

        const id = `conv_${Date.now()}_${uuidv4().slice(0, 8)}`;
        const timestamp = new Date().toISOString();

        try {
            // Generate high-quality embedding (3072 dimensions)
            const embedding = await this._generateEmbedding(conversation.content);

            // Prepare document for Azure Search
            const document = {
                id,
                type: 'conversation',
                content: conversation.content,
                timestamp,
                embedding,
                duration_minutes: metadata.duration_minutes || 0,
                messages_count: metadata.messages_count || 0,
                topics: metadata.topics || [],
                files_modified: metadata.files_modified || [],
                decisions_made: metadata.decisions_made || 0,
                code_created: metadata.code_created || false,
                // Search-optimized fields
                searchable_content: conversation.content.toLowerCase(),
                year: new Date(timestamp).getFullYear(),
                month: new Date(timestamp).getMonth() + 1
            };

            // Store in Azure Search
            await this.searchClient.uploadDocuments([document]);

            this._updateStats('conversation', embedding.usage.total_tokens);
            console.log(`💾 [SSM] Conversa armazenada: ${id}`);
            
            return id;
        } catch (error) {
            this.stats.errors++;
            console.error('❌ [SSM] Erro ao armazenar conversa:', error);
            throw error;
        }
    }

    /**
     * Store a code change in memory
     */
    async storeCodeChange(file, changes, reason, metadata = {}) {
        await this._ensureInitialized();

        const id = `code_${Date.now()}_${uuidv4().slice(0, 8)}`;
        const timestamp = new Date().toISOString();

        try {
            const content = `File: ${file}\nChanges: ${changes}\nReason: ${reason}`;
            const embedding = await this._generateEmbedding(content);

            const document = {
                id,
                type: 'code_change',
                content,
                timestamp,
                embedding,
                file,
                reason,
                lines_added: metadata.lines_added || 0,
                lines_removed: metadata.lines_removed || 0,
                related_conversation: metadata.related_conversation || '',
                decision_id: metadata.decision_id || '',
                // Search-optimized fields
                searchable_content: content.toLowerCase(),
                file_extension: file.split('.').pop(),
                year: new Date(timestamp).getFullYear(),
                month: new Date(timestamp).getMonth() + 1
            };

            await this.searchClient.uploadDocuments([document]);

            this._updateStats('code_change', embedding.usage.total_tokens);
            console.log(`💾 [SSM] Código armazenado: ${id} (${file})`);
            
            return id;
        } catch (error) {
            this.stats.errors++;
            console.error('❌ [SSM] Erro ao armazenar código:', error);
            throw error;
        }
    }

    /**
     * Store a technical decision
     */
    async storeTechnicalDecision(decision, reason, alternatives = [], metadata = {}) {
        await this._ensureInitialized();

        const id = `dec_${Date.now()}_${uuidv4().slice(0, 8)}`;
        const timestamp = new Date().toISOString();

        try {
            const content = `Decision: ${decision}\nReason: ${reason}\nAlternatives: ${alternatives.join(', ')}`;
            const embedding = await this._generateEmbedding(content);

            const document = {
                id,
                type: 'technical_decision',
                content,
                timestamp,
                embedding,
                decision,
                reason,
                alternatives,
                chosen_alternative: metadata.chosen_alternative || decision,
                impact: metadata.impact || 'medium',
                reversible: metadata.reversible !== false,
                related_files: metadata.related_files || [],
                related_conversation: metadata.related_conversation || '',
                // Search-optimized fields
                searchable_content: content.toLowerCase(),
                impact_level: metadata.impact || 'medium',
                year: new Date(timestamp).getFullYear(),
                month: new Date(timestamp).getMonth() + 1
            };

            await this.searchClient.uploadDocuments([document]);

            this._updateStats('technical_decision', embedding.usage.total_tokens);
            console.log(`💾 [SSM] Decisão armazenada: ${id}`);
            
            return id;
        } catch (error) {
            this.stats.errors++;
            console.error('❌ [SSM] Erro ao armazenar decisão:', error);
            throw error;
        }
    }

    /**
     * Search memories with semantic similarity
     */
    async searchMemories(query, options = {}) {
        await this._ensureInitialized();

        const {
            limit = 10,
            type = null,
            threshold = 0.7,
            timeRange = null // 'last_week', 'last_month', 'last_year'
        } = options;

        try {
            // Generate embedding for query
            const queryEmbedding = await this._generateEmbedding(query);

            // Build search filters
            const filters = [];
            if (type) filters.push(`type eq '${type}'`);
            if (timeRange) {
                const date = this._getDateRange(timeRange);
                filters.push(`timestamp ge ${date.toISOString()}`);
            }

            const filterExpression = filters.length > 0 ? filters.join(' and ') : null;

            // Perform vector search
            const searchResults = await this.searchClient.search(query, {
                searchFields: ['searchable_content'],
                select: ['id', 'type', 'content', 'timestamp', 'file', 'decision', 'reason'],
                top: limit,
                filter: filterExpression,
                vectorSearchOptions: {
                    queries: [{
                        kind: 'vector',
                        vector: queryEmbedding.data[0].embedding,
                        fields: ['embedding'],
                        kNearestNeighborsCount: limit
                    }]
                }
            });

            const memories = [];
            for await (const result of searchResults.results) {
                if (result.score >= threshold) {
                    memories.push({
                        id: result.document.id,
                        type: result.document.type,
                        content: result.document.content,
                        timestamp: result.document.timestamp,
                        score: result.score,
                        metadata: {
                            file: result.document.file,
                            decision: result.document.decision,
                            reason: result.document.reason
                        }
                    });
                }
            }

            console.log(`🔍 [SSM] Busca realizada: ${memories.length} resultados para "${query}"`);
            return {
                query,
                memories,
                total: memories.length,
                hasResults: memories.length > 0
            };

        } catch (error) {
            console.error('❌ [SSM] Erro na busca:', error);
            return { query, memories: [], total: 0, hasResults: false };
        }
    }

    /**
     * Get memory statistics
     */
    async getMemoryStats() {
        await this._ensureInitialized();

        try {
            const totalCount = await this.searchClient.getDocumentsCount();
            
            // Count by type
            const conversationCount = await this._getCountByType('conversation');
            const codeChangeCount = await this._getCountByType('code_change');
            const decisionCount = await this._getCountByType('technical_decision');

            return {
                ...this.stats,
                totalMemories: totalCount,
                conversations: conversationCount,
                codeChanges: codeChangeCount,
                decisions: decisionCount,
                averageCostPerEmbedding: this.stats.totalEmbeddings > 0
                    ? this.stats.totalCost / this.stats.totalEmbeddings
                    : 0,
                successRate: this.stats.totalEmbeddings > 0
                    ? ((this.stats.totalEmbeddings - this.stats.errors) / this.stats.totalEmbeddings * 100).toFixed(2) + '%'
                    : '100%'
            };
        } catch (error) {
            console.error('❌ [SSM] Erro ao obter estatísticas:', error);
            return { ...this.stats, totalMemories: 0 };
        }
    }

    /**
     * Delete a memory by ID
     */
    async deleteMemory(memoryId) {
        await this._ensureInitialized();

        try {
            await this.searchClient.deleteDocuments([{ id: memoryId }]);
            console.log(`🗑️ [SSM] Memória deletada: ${memoryId}`);
            return true;
        } catch (error) {
            console.error(`❌ [SSM] Erro ao deletar ${memoryId}:`, error);
            return false;
        }
    }

    /**
     * Create checkpoint - backup current session
     */
    async createCheckpoint(description) {
        const timestamp = new Date().toISOString();
        const checkpointId = `checkpoint_${Date.now()}_${uuidv4().slice(0, 8)}`;
        
        const stats = await this.getMemoryStats();
        const content = `Checkpoint: ${description}\nTimestamp: ${timestamp}\nTotal Memories: ${stats.totalMemories}\nStats: ${JSON.stringify(stats)}`;
        
        return await this.storeConversation(
            { content },
            { 
                duration_minutes: 0,
                messages_count: 0,
                topics: ['checkpoint'],
                checkpoint_description: description
            }
        );
    }

    // Private methods
    async _generateEmbedding(text) {
        const response = await this.openai.embeddings.create({
            model: 'text-embedding-3-large',
            input: text,
            dimensions: 3072 // Maximum quality - seu modelo configurado
        });
        
        this.stats.totalEmbeddings++;
        return response;
    }

    async _getCountByType(type) {
        try {
            const searchResults = await this.searchClient.search('*', {
                filter: `type eq '${type}'`,
                top: 0,
                includeTotalCount: true
            });
            return searchResults.count || 0;
        } catch (error) {
            return 0;
        }
    }

    _updateStats(type, tokens) {
        this.stats.totalTokens += tokens;
        // OpenAI text-embedding-3-large: $0.00013 per 1K tokens
        this.stats.totalCost += (tokens / 1000) * 0.00013;
        this.stats.lastSync = new Date().toISOString();
    }

    _getDateRange(range) {
        const now = new Date();
        switch (range) {
            case 'last_week': return new Date(now.setDate(now.getDate() - 7));
            case 'last_month': return new Date(now.setMonth(now.getMonth() - 1));
            case 'last_year': return new Date(now.setFullYear(now.getFullYear() - 1));
            default: return new Date(0);
        }
    }

    async _ensureInitialized() {
        if (!this.initialized) {
            await this.initialize();
        }
    }

    _validateEnvironment() {
        const required = [
            'AZURE_SEARCH_ENDPOINT',
            'AZURE_SEARCH_API_KEY'
        ];
        
        // Either OpenAI API key OR Azure OpenAI config (embeddings only need API key + endpoint)
        const hasOpenAI = process.env.OPENAI_API_KEY;
        const hasAzureOpenAI = process.env.AZURE_OPENAI_API_KEY &&
                              (process.env.AZURE_OPENAI_ENDPOINT || process.env.AZURE_FOUNDRY_ENDPOINT);

        if (!hasOpenAI && !hasAzureOpenAI) {
            throw new Error('Missing OpenAI API configuration. Need either OPENAI_API_KEY or Azure OpenAI config (AZURE_OPENAI_API_KEY + AZURE_OPENAI_ENDPOINT/AZURE_FOUNDRY_ENDPOINT).');
        }

        const missing = required.filter(key => !process.env[key]);
        if (missing.length > 0) {
            throw new Error(`Missing environment variables: ${missing.join(', ')}`);
        }

        console.log('✅ [SSM] Configuração Azure validada:');
        console.log(`   🔑 API Key: ${process.env.AZURE_OPENAI_API_KEY ? 'CONFIGURADA' : 'AUSENTE'}`);
        console.log(`   🌐 Endpoint: ${process.env.AZURE_OPENAI_ENDPOINT || process.env.AZURE_FOUNDRY_ENDPOINT}`);
        console.log(`   🔍 Search: ${process.env.AZURE_SEARCH_ENDPOINT}`);
    }
}

    // Integrated from taila-embedding.service.js
    async _generateWithRetry(text, maxRetries = 3) {
        let lastError;
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                return await this._generateEmbedding(text);
            } catch (error) {
                lastError = error;
                if (attempt < maxRetries) {
                    const delay = Math.pow(2, attempt) * 1000;
                    console.warn(`⚠️ Tentativa ${attempt} falhou, tentando novamente em ${delay}ms...`);
                    await this._sleep(delay);
                }
            }
        }
        throw new Error(`Falha após ${maxRetries} tentativas: ${lastError.message}`);
    }

    async generateEmbeddings(texts) {
        if (!Array.isArray(texts) || texts.length === 0) {
            throw new Error('Texts must be a non-empty array');
        }
        const embeddings = [];
        const batchSize = 10;
        for (let i = 0; i < texts.length; i += batchSize) {
            const batch = texts.slice(i, i + batchSize);
            const batchPromises = batch.map(text => this._generateWithRetry(text));
            const batchResults = await Promise.all(batchPromises);
            embeddings.push(...batchResults);
            if (i + batchSize < texts.length) {
                await this._sleep(100);
            }
        }
        return embeddings;
    }

    estimateCost(text) {
        const tokens = this._estimateTokens(text);
        return this._calculateCost(tokens);
    }

    resetStats() {
        this.stats = { totalEmbeddings: 0, totalTokens: 0, totalCost: 0, errors: 0, lastSync: null };
    }

    _estimateTokens(text) {
        return Math.ceil(text.length / 4);
    }

    _calculateCost(tokens) {
        return (tokens / 1000) * 0.00013;
    }

    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

// Export singleton instance
const ssmService = new TailaMemorySSMService();
export default ssmService;