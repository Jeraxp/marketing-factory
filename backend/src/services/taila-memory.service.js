import { initializeTailaCollections, getTailaCollection } from '../config/taila-collections.js';
import embeddingService from './taila-embedding.service.js';
import config from '../config/taila-memory.config.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * TAILA ASI Memory Service
 * 
 * Gerencia o armazenamento e recuperação de memórias da TAILA
 * Conversas, mudanças de código, decisões técnicas e documentos
 */

class TailaMemoryService {
    constructor() {
        this.collections = null;
        this.initialized = false;
    }

    /**
     * Initialize memory service and collections
     */
    async initialize() {
        if (this.initialized) {
            return;
        }

        try {
            this.collections = await initializeTailaCollections();
            this.initialized = true;
            console.log('✅ TAILA Memory Service inicializado');
        } catch (error) {
            console.error('❌ Erro ao inicializar TAILA Memory Service:', error);
            throw error;
        }
    }

    /**
     * Store a conversation in memory
     * @param {Object} conversation - Conversation object
     * @param {Object} metadata - Additional metadata
     * @returns {Promise<string>} Memory ID
     */
    async storeConversation(conversation, metadata = {}) {
        await this._ensureInitialized();

        const id = `conv_${Date.now()}_${uuidv4().slice(0, 8)}`;
        const timestamp = new Date().toISOString();

        try {
            // Generate embedding for conversation content
            const embedding = await embeddingService.generateEmbedding(conversation.content);

            // Prepare metadata (ChromaDB only accepts primitives, not arrays)
            const fullMetadata = {
                id,
                type: 'conversation',
                timestamp,
                duration_minutes: metadata.duration_minutes || 0,
                messages_count: metadata.messages_count || 0,
                topics: (metadata.topics || []).join(', '), // Convert array to string
                files_modified: (metadata.files_modified || []).join(', '), // Convert array to string
                decisions_made: metadata.decisions_made || 0,
                code_created: metadata.code_created || false
            };

            // Store in ChromaDB
            await this.collections.conversations.add({
                ids: [id],
                embeddings: [embedding],
                documents: [conversation.content],
                metadatas: [fullMetadata]
            });

            console.log(`💾 Conversa armazenada: ${id}`);
            return id;
        } catch (error) {
            console.error('❌ Erro ao armazenar conversa:', error);
            throw error;
        }
    }

    /**
     * Store a code change in memory
     * @param {string} file - File path
     * @param {string} changes - Description of changes
     * @param {string} reason - Reason for changes
     * @param {Object} metadata - Additional metadata
     * @returns {Promise<string>} Memory ID
     */
    async storeCodeChange(file, changes, reason, metadata = {}) {
        await this._ensureInitialized();

        const id = `code_${Date.now()}_${uuidv4().slice(0, 8)}`;
        const timestamp = new Date().toISOString();

        try {
            // Create content for embedding
            const content = `File: ${file}\nChanges: ${changes}\nReason: ${reason}`;
            const embedding = await embeddingService.generateEmbedding(content);

            // Prepare metadata (ChromaDB only accepts primitives)
            const fullMetadata = {
                id,
                type: 'code_change',
                timestamp,
                file,
                reason,
                lines_added: metadata.lines_added || 0,
                lines_removed: metadata.lines_removed || 0,
                related_conversation: metadata.related_conversation || '',
                decision_id: metadata.decision_id || ''
            };

            // Store in ChromaDB
            await this.collections.codeChanges.add({
                ids: [id],
                embeddings: [embedding],
                documents: [content],
                metadatas: [fullMetadata]
            });

            console.log(`💾 Mudança de código armazenada: ${id} (${file})`);
            return id;
        } catch (error) {
            console.error('❌ Erro ao armazenar mudança de código:', error);
            throw error;
        }
    }

    /**
     * Store a technical decision in memory
     * @param {string} decision - The decision made
     * @param {string} reason - Reason for the decision
     * @param {string[]} alternatives - Alternative options considered
     * @param {Object} metadata - Additional metadata
     * @returns {Promise<string>} Memory ID
     */
    async storeTechnicalDecision(decision, reason, alternatives = [], metadata = {}) {
        await this._ensureInitialized();

        const id = `dec_${Date.now()}_${uuidv4().slice(0, 8)}`;
        const timestamp = new Date().toISOString();

        try {
            // Create content for embedding
            const content = `Decision: ${decision}\nReason: ${reason}\nAlternatives: ${alternatives.join(', ')}`;
            const embedding = await embeddingService.generateEmbedding(content);

            // Prepare metadata (ChromaDB only accepts primitives, not arrays)
            const fullMetadata = {
                id,
                type: 'technical_decision',
                timestamp,
                decision,
                reason,
                alternatives: alternatives.join(', '), // Convert array to string
                chosen_alternative: metadata.chosen_alternative || decision,
                impact: metadata.impact || 'medium',
                reversible: metadata.reversible !== false,
                related_files: (metadata.related_files || []).join(', '), // Convert array to string
                related_conversation: metadata.related_conversation || ''
            };

            // Store in ChromaDB
            await this.collections.decisions.add({
                ids: [id],
                embeddings: [embedding],
                documents: [content],
                metadatas: [fullMetadata]
            });

            console.log(`💾 Decisão técnica armazenada: ${id}`);
            return id;
        } catch (error) {
            console.error('❌ Erro ao armazenar decisão técnica:', error);
            throw error;
        }
    }

    /**
     * Get a specific memory by ID
     * @param {string} memoryId - Memory ID
     * @returns {Promise<Object|null>} Memory object or null
     */
    async getMemory(memoryId) {
        await this._ensureInitialized();

        try {
            // Determine collection based on ID prefix
            const collectionName = this._getCollectionFromId(memoryId);
            const collection = this.collections[collectionName];

            if (!collection) {
                throw new Error(`Collection not found for ID: ${memoryId}`);
            }

            const result = await collection.get({
                ids: [memoryId]
            });

            if (result.ids.length === 0) {
                return null;
            }

            return {
                id: result.ids[0],
                content: result.documents[0],
                metadata: result.metadatas[0]
            };
        } catch (error) {
            console.error(`❌ Erro ao buscar memória ${memoryId}:`, error);
            return null;
        }
    }

    /**
     * Delete a specific memory
     * @param {string} memoryId - Memory ID
     * @returns {Promise<boolean>} Success status
     */
    async deleteMemory(memoryId) {
        await this._ensureInitialized();

        try {
            const collectionName = this._getCollectionFromId(memoryId);
            const collection = this.collections[collectionName];

            if (!collection) {
                throw new Error(`Collection not found for ID: ${memoryId}`);
            }

            await collection.delete({
                ids: [memoryId]
            });

            console.log(`🗑️ Memória deletada: ${memoryId}`);
            return true;
        } catch (error) {
            console.error(`❌ Erro ao deletar memória ${memoryId}:`, error);
            return false;
        }
    }

    /**
     * Get memory statistics
     * @returns {Promise<Object>} Statistics object
     */
    async getMemoryStats() {
        await this._ensureInitialized();

        try {
            const stats = {
                conversations: await this._getCollectionCount('conversations'),
                codeChanges: await this._getCollectionCount('codeChanges'),
                decisions: await this._getCollectionCount('decisions'),
                docs: await this._getCollectionCount('docs'),
                total: 0,
                embeddingStats: embeddingService.getEmbeddingStats()
            };

            stats.total = stats.conversations + stats.codeChanges + stats.decisions + stats.docs;

            return stats;
        } catch (error) {
            console.error('❌ Erro ao obter estatísticas:', error);
            throw error;
        }
    }

    /**
     * Clear old memories (older than specified days)
     * @param {number} olderThanDays - Delete memories older than this many days
     * @returns {Promise<number>} Number of memories deleted
     */
    async clearOldMemories(olderThanDays = config.autoCleanupDays) {
        await this._ensureInitialized();

        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        const cutoffTimestamp = cutoffDate.toISOString();

        let totalDeleted = 0;

        try {
            for (const [collectionName, collection] of Object.entries(this.collections)) {
                const allMemories = await collection.get();

                const oldMemoryIds = allMemories.ids.filter((id, index) => {
                    const metadata = allMemories.metadatas[index];
                    return metadata.timestamp < cutoffTimestamp;
                });

                if (oldMemoryIds.length > 0) {
                    await collection.delete({
                        ids: oldMemoryIds
                    });
                    totalDeleted += oldMemoryIds.length;
                }
            }

            console.log(`🗑️ ${totalDeleted} memórias antigas deletadas (>${olderThanDays} dias)`);
            return totalDeleted;
        } catch (error) {
            console.error('❌ Erro ao limpar memórias antigas:', error);
            throw error;
        }
    }

    /**
     * Ensure service is initialized
     * @private
     */
    async _ensureInitialized() {
        if (!this.initialized) {
            await this.initialize();
        }
    }

    /**
     * Get collection name from memory ID
     * @private
     * @param {string} memoryId - Memory ID
     * @returns {string} Collection name
     */
    _getCollectionFromId(memoryId) {
        if (memoryId.startsWith('conv_')) return 'conversations';
        if (memoryId.startsWith('code_')) return 'codeChanges';
        if (memoryId.startsWith('dec_')) return 'decisions';
        if (memoryId.startsWith('doc_')) return 'docs';
        throw new Error(`Unknown memory ID format: ${memoryId}`);
    }

    /**
     * Get count of items in a collection
     * @private
     * @param {string} collectionName - Collection name
     * @returns {Promise<number>} Count
     */
    async _getCollectionCount(collectionName) {
        try {
            const collection = this.collections[collectionName];
            const result = await collection.get();
            return result.ids.length;
        } catch (error) {
            return 0;
        }
    }
}

// Export singleton instance
const memoryService = new TailaMemoryService();
export default memoryService;
