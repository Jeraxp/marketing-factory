import { getTailaCollection } from '../config/taila-collections.js';
import embeddingService from './taila-embedding.service.js';
import config from '../config/taila-memory.config.js';

/**
 * TAILA ASI Context Service
 * 
 * Recupera e formata contexto relevante da memória para injeção nos prompts
 * Usa busca semântica com ranking por relevância e recência
 */

class TailaContextService {
    constructor() {
        this.initialized = false;
    }

    /**
     * Get relevant context for a query
     * @param {string} query - User query or message
     * @param {Object} options - Search options
     * @returns {Promise<Object>} Context object with memories
     */
    async getRelevantContext(query, options = {}) {
        const {
            limit = config.contextLimit,
            threshold = config.relevanceThreshold,
            includeConversations = true,
            includeCodeChanges = true,
            includeDecisions = true,
            includeDocs = true
        } = options;

        try {
            // Generate query embedding
            const queryEmbedding = await embeddingService.generateEmbedding(query);

            // Search all relevant collections in parallel
            const searches = [];

            if (includeConversations) {
                searches.push(this.searchConversations(queryEmbedding, limit));
            }
            if (includeCodeChanges) {
                searches.push(this.searchCodeChanges(queryEmbedding, limit));
            }
            if (includeDecisions) {
                searches.push(this.searchDecisions(queryEmbedding, limit));
            }
            if (includeDocs) {
                searches.push(this.searchDocs(queryEmbedding, limit));
            }

            const results = await Promise.all(searches);

            // Flatten and combine all results
            const allMemories = results.flat();

            // Filter by relevance threshold
            const relevantMemories = allMemories.filter(
                memory => memory.score >= threshold
            );

            // Rank by relevance and recency
            const rankedMemories = this.rankMemories(relevantMemories, query);

            // Take top N
            const topMemories = rankedMemories.slice(0, limit);

            return {
                query,
                memoriesFound: topMemories.length,
                memories: topMemories,
                hasContext: topMemories.length > 0
            };
        } catch (error) {
            console.error('❌ Erro ao buscar contexto relevante:', error);
            return {
                query,
                memoriesFound: 0,
                memories: [],
                hasContext: false,
                error: error.message
            };
        }
    }

    /**
     * Search conversations
     * @param {number[]|string} queryOrEmbedding - Query embedding or text
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Search results
     */
    async searchConversations(queryOrEmbedding, limit = 5) {
        return await this._searchCollection('conversations', queryOrEmbedding, limit);
    }

    /**
     * Search code changes
     * @param {number[]|string} queryOrEmbedding - Query embedding or text
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Search results
     */
    async searchCodeChanges(queryOrEmbedding, limit = 5) {
        return await this._searchCollection('codeChanges', queryOrEmbedding, limit);
    }

    /**
     * Search technical decisions
     * @param {number[]|string} queryOrEmbedding - Query embedding or text
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Search results
     */
    async searchDecisions(queryOrEmbedding, limit = 5) {
        return await this._searchCollection('decisions', queryOrEmbedding, limit);
    }

    /**
     * Search project documents
     * @param {number[]|string} queryOrEmbedding - Query embedding or text
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Search results
     */
    async searchDocs(queryOrEmbedding, limit = 5) {
        return await this._searchCollection('docs', queryOrEmbedding, limit);
    }

    /**
     * Rank memories by relevance and recency
     * @param {Array} memories - Array of memory objects
     * @param {string} query - Original query
     * @returns {Array} Ranked memories
     */
    rankMemories(memories, query) {
        const now = new Date();

        return memories.map(memory => {
            // Calculate recency score (decay over time)
            const memoryDate = new Date(memory.metadata.timestamp);
            const daysOld = (now.getTime() - memoryDate.getTime()) / (1000 * 60 * 60 * 24);
            const recencyScore = Math.pow(config.recencyDecayFactor, daysOld);

            // Boost score for technical decisions
            const typeBoost = memory.metadata.type === 'technical_decision' ? 1.2 : 1.0;

            // Combined score
            const finalScore = memory.score * recencyScore * typeBoost;

            return {
                ...memory,
                recencyScore,
                finalScore
            };
        }).sort((a, b) => b.finalScore - a.finalScore);
    }

    /**
     * Format context for prompt injection
     * @param {Array} memories - Array of memory objects
     * @returns {string} Formatted context string
     */
    formatContextForPrompt(memories) {
        if (!memories || memories.length === 0) {
            return '';
        }

        let context = '## Contexto Relevante da Memória\n\n';
        context += 'Aqui estão informações relevantes de conversas e decisões anteriores:\n\n';

        memories.forEach((memory, index) => {
            const { metadata, content } = memory;
            const date = new Date(metadata.timestamp).toLocaleDateString('pt-BR');

            context += `### Memória ${index + 1} (${metadata.type}) - ${date}\n`;

            if (metadata.type === 'conversation') {
                context += `**Tópicos**: ${metadata.topics?.join(', ') || 'N/A'}\n`;
                if (metadata.files_modified?.length > 0) {
                    context += `**Arquivos modificados**: ${metadata.files_modified.join(', ')}\n`;
                }
            } else if (metadata.type === 'code_change') {
                context += `**Arquivo**: ${metadata.file}\n`;
                context += `**Razão**: ${metadata.reason}\n`;
            } else if (metadata.type === 'technical_decision') {
                context += `**Decisão**: ${metadata.decision}\n`;
                context += `**Razão**: ${metadata.reason}\n`;
                context += `**Impacto**: ${metadata.impact}\n`;
            }

            // Add content (truncated if too long)
            const maxContentLength = 500;
            const truncatedContent = content.length > maxContentLength
                ? content.substring(0, maxContentLength) + '...'
                : content;

            context += `\n${truncatedContent}\n\n`;
            context += '---\n\n';
        });

        return context;
    }

    /**
     * Search a specific collection
     * @private
     * @param {string} collectionName - Collection name
     * @param {number[]|string} queryOrEmbedding - Query embedding or text
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Search results
     */
    async _searchCollection(collectionName, queryOrEmbedding, limit) {
        try {
            const collection = await getTailaCollection(config.collections[collectionName]);

            // If query is string, generate embedding
            let queryEmbedding = queryOrEmbedding;
            if (typeof queryOrEmbedding === 'string') {
                queryEmbedding = await embeddingService.generateEmbedding(queryOrEmbedding);
            }

            // Query ChromaDB
            const results = await collection.query({
                queryEmbeddings: [queryEmbedding],
                nResults: limit
            });

            // Format results
            if (!results.ids[0] || results.ids[0].length === 0) {
                return [];
            }

            return results.ids[0].map((id, index) => ({
                id,
                content: results.documents[0][index],
                metadata: results.metadatas[0][index],
                score: 1 - (results.distances[0][index] || 0), // Convert distance to similarity
                collection: collectionName
            }));
        } catch (error) {
            console.error(`❌ Erro ao buscar em ${collectionName}:`, error);
            return [];
        }
    }
}

// Export singleton instance
const contextService = new TailaContextService();
export default contextService;
