import { getOrCreateCollection } from './chromadb.js';
import config from './taila-memory.config.js';

/**
 * TAILA ASI Memory Collections Schema
 * 
 * Define e inicializa as collections do ChromaDB para o sistema de memória
 */

/**
 * Initialize all TAILA memory collections
 * @returns {Promise<Object>} Object with all collection instances
 */
export async function initializeTailaCollections() {
    console.log('🧠 Inicializando collections da TAILA ASI Memory...');

    try {
        const collections = {
            conversations: await getOrCreateCollection(config.collections.conversations),
            codeChanges: await getOrCreateCollection(config.collections.codeChanges),
            decisions: await getOrCreateCollection(config.collections.decisions),
            docs: await getOrCreateCollection(config.collections.docs)
        };

        console.log('✅ Collections da TAILA inicializadas com sucesso');
        return collections;
    } catch (error) {
        console.error('❌ Erro ao inicializar collections da TAILA:', error);
        throw error;
    }
}

/**
 * Get a specific TAILA collection
 * @param {string} collectionName - Name of the collection
 * @returns {Promise<Object>} Collection instance
 */
export async function getTailaCollection(collectionName) {
    const collectionKey = Object.keys(config.collections).find(
        key => config.collections[key] === collectionName
    );

    if (!collectionKey) {
        throw new Error(`Collection ${collectionName} não encontrada na configuração`);
    }

    return await getOrCreateCollection(collectionName);
}

/**
 * Collection metadata schemas
 */
export const schemas = {
    conversation: {
        type: 'conversation',
        required: ['timestamp', 'duration_minutes', 'messages_count'],
        optional: ['topics', 'files_modified', 'decisions_made', 'code_created']
    },

    codeChange: {
        type: 'code_change',
        required: ['timestamp', 'file', 'reason'],
        optional: ['lines_added', 'lines_removed', 'related_conversation', 'decision_id']
    },

    decision: {
        type: 'technical_decision',
        required: ['timestamp', 'decision', 'reason'],
        optional: ['alternatives', 'chosen_alternative', 'impact', 'reversible', 'related_files', 'related_conversation']
    },

    document: {
        type: 'project_document',
        required: ['timestamp', 'source'],
        optional: ['document_type', 'importance', 'last_updated', 'sections']
    }
};

export default {
    initializeTailaCollections,
    getTailaCollection,
    schemas
};
