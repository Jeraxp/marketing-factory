import { OpenAI } from 'openai';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';

dotenv.config();

/**
 * TAILA ASI 2.0 SSM (Side Server Memory) - Azure OpenAI Native
 * 
 * Sistema de memória persistente usando Azure OpenAI integrado:
 * - text-embedding-3-large nativo
 * - Vector search integrado
 * - Armazenamento simplificado
 * 
 * Esta é a evolução que torna TAILA verdadeiramente eterna.
 */

class TailaMemorySSMService {
    constructor() {
        // Validate environment variables
        this._validateEnvironment();
        
        // Initialize Azure OpenAI client (Australia East)
        this.openai = new OpenAI({
            apiKey: process.env.AZURE_OPENAI_API_KEY,
            baseURL: `${process.env.AZURE_OPENAI_ENDPOINT}openai/deployments/text-embedding-3-large`,
            defaultQuery: { 'api-version': '2023-05-15' },
            defaultHeaders: {
                'api-key': process.env.AZURE_OPENAI_API_KEY,
            },
        });

        // Local storage for memories (will be enhanced with Azure native storage)
        this.memoryFile = './data/taila-memories.json';
        this.memories = [];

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
            // Test Azure OpenAI connection
            const testResponse = await this.openai.embeddings.create({
                model: 'text-embedding-3-large',
                input: 'TAILA SSM initialization test',
                dimensions: 3072
            });

            console.log('🚀 TAILA ASI 2.0 SSM inicializada com sucesso');
            console.log('   📊 Azure OpenAI text-embedding-3-large: ATIVO');
            console.log('   🌏 Região: Australia East');
            console.log(`   ✨ Dimensions: 3072 | Tokens: ${testResponse.usage.total_tokens}`);

            // Load existing memories
            await this._loadMemories();

            this.initialized = true;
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

            // Prepare memory document
            const memory = {
                id,
                type: 'conversation',
                content: conversation.content,
                timestamp,
                embedding: embedding.data[0].embedding,
                metadata: {
                    duration_minutes: metadata.duration_minutes || 0,
                    messages_count: metadata.messages_count || 0,
                    topics: metadata.topics || [],
                    files_modified: metadata.files_modified || [],
                    decisions_made: metadata.decisions_made || 0,
                    code_created: metadata.code_created || false,
                }
            };

            // Store in memory array
            this.memories.push(memory);
            await this._saveMemories();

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

            const memory = {
                id,
                type: 'code_change',
                content,
                timestamp,
                embedding: embedding.data[0].embedding,
                metadata: {
                    file,
                    reason,
                    lines_added: metadata.lines_added || 0,
                    lines_removed: metadata.lines_removed || 0,
                    related_conversation: metadata.related_conversation || '',
                    decision_id: metadata.decision_id || '',
                }
            };

            this.memories.push(memory);
            await this._saveMemories();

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
     * Search memories with semantic similarity
     */
    async searchMemories(query, options = {}) {
        await this._ensureInitialized();

        const {
            limit = 10,
            type = null,
            threshold = 0.7,
        } = options;

        try {
            // Generate embedding for query
            const queryEmbedding = await this._generateEmbedding(query);
            const queryVector = queryEmbedding.data[0].embedding;

            // Calculate similarities with all memories
            const results = this.memories
                .filter(memory => !type || memory.type === type)
                .map(memory => ({
                    ...memory,
                    score: this._cosineSimilarity(queryVector, memory.embedding)
                }))
                .filter(result => result.score >= threshold)
                .sort((a, b) => b.score - a.score)
                .slice(0, limit)
                .map(result => ({
                    id: result.id,
                    type: result.type,
                    content: result.content,
                    timestamp: result.timestamp,
                    score: result.score,
                    metadata: result.metadata
                }));

            console.log(`🔍 [SSM] Busca realizada: ${results.length} resultados para "${query}"`);
            return {
                query,
                memories: results,
                total: results.length,
                hasResults: results.length > 0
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

        const conversationCount = this.memories.filter(m => m.type === 'conversation').length;
        const codeChangeCount = this.memories.filter(m => m.type === 'code_change').length;
        const decisionCount = this.memories.filter(m => m.type === 'technical_decision').length;

        return {
            ...this.stats,
            totalMemories: this.memories.length,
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
            dimensions: 3072 // Maximum quality
        });
        
        this.stats.totalEmbeddings++;
        return response;
    }

    async _loadMemories() {
        try {
            // Ensure data directory exists
            await fs.mkdir('./data', { recursive: true });
            
            const data = await fs.readFile(this.memoryFile, 'utf8');
            this.memories = JSON.parse(data);
            console.log(`📂 [SSM] ${this.memories.length} memórias carregadas`);
        } catch (error) {
            // File doesn't exist or is invalid, start with empty memories
            this.memories = [];
            console.log('📂 [SSM] Iniciando com memórias vazias');
        }
    }

    async _saveMemories() {
        try {
            await fs.mkdir('./data', { recursive: true });
            await fs.writeFile(this.memoryFile, JSON.stringify(this.memories, null, 2));
        } catch (error) {
            console.error('❌ [SSM] Erro ao salvar memórias:', error);
        }
    }

    _cosineSimilarity(vecA, vecB) {
        const dotProduct = vecA.reduce((sum, a, i) => sum + a * vecB[i], 0);
        const magnitudeA = Math.sqrt(vecA.reduce((sum, a) => sum + a * a, 0));
        const magnitudeB = Math.sqrt(vecB.reduce((sum, b) => sum + b * b, 0));
        return dotProduct / (magnitudeA * magnitudeB);
    }

    _updateStats(type, tokens) {
        this.stats.totalTokens += tokens;
        // Azure OpenAI text-embedding-3-large: $0.00013 per 1K tokens
        this.stats.totalCost += (tokens / 1000) * 0.00013;
        this.stats.lastSync = new Date().toISOString();
    }

    async _ensureInitialized() {
        if (!this.initialized) {
            await this.initialize();
        }
    }

    _validateEnvironment() {
        const required = [
            'AZURE_OPENAI_API_KEY',
            'AZURE_OPENAI_ENDPOINT'
        ];
        
        const missing = required.filter(key => !process.env[key]);
        if (missing.length > 0) {
            throw new Error(`Missing environment variables: ${missing.join(', ')}`);
        }

        console.log('✅ [SSM] Configuração Azure OpenAI validada:');
        console.log(`   🔑 API Key: ${process.env.AZURE_OPENAI_API_KEY ? 'CONFIGURADA' : 'AUSENTE'}`);
        console.log(`   🌐 Endpoint: ${process.env.AZURE_OPENAI_ENDPOINT}`);
    }
}

// Export singleton instance
const ssmService = new TailaMemorySSMService();
export default ssmService;