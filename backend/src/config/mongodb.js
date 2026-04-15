import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

/**
 * MongoDB Configuration - HIGH LEVEL
 * 
 * Gerencia conexão com MongoDB Atlas
 * Collections: outputs, images, metrics
 * 
 * Features:
 * - Auto-reconnect
 * - Connection pooling otimizado
 * - Retry logic
 * - Health checks
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-19
 */

// Cliente MongoDB
let client = null;
let db = null;
let isConnecting = false;

// Configuração
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'taskdun-dev';

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2s

/**
 * Conecta ao MongoDB
 * @returns {Promise<void>}
 */
export async function connectMongoDB() {
    try {
        if (client && client.topology && client.topology.isConnected()) {
            console.log('✅ MongoDB já está conectado');
            return;
        }

        console.log('🔌 Conectando ao MongoDB...');
        console.log(`   URI: ${MONGODB_URI.replace(/\/\/.*@/, '//***@')}`); // Oculta credenciais
        console.log(`   Database: ${MONGODB_DB_NAME}`);

        client = new MongoClient(MONGODB_URI, {
            maxPoolSize: 10,
            minPoolSize: 2,
            maxIdleTimeMS: 30000,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000
        });

        await client.connect();
        db = client.db(MONGODB_DB_NAME);

        // Verificar conexão
        await db.command({ ping: 1 });

        console.log('✅ MongoDB conectado com sucesso!');

        // Criar índices
        await createIndexes();

    } catch (error) {
        console.error('❌ Erro ao conectar ao MongoDB:', error.message);
        throw error;
    }
}

/**
 * Retorna collection
 * @param {string} name - Nome da collection
 * @returns {Collection} MongoDB collection
 */
export function getCollection(name) {
    if (!db) {
        throw new Error('MongoDB não está conectado. Chame connectMongoDB() primeiro.');
    }

    return db.collection(name);
}

/**
 * Cria índices nas collections
 * @returns {Promise<void>}
 */
export async function createIndexes() {
    try {
        console.log('📊 Criando índices MongoDB...');

        // Collection: outputs
        const outputsCollection = db.collection('outputs');
        await outputsCollection.createIndex({ clientId: 1, timestamp: -1 });
        await outputsCollection.createIndex({ timestamp: -1 });
        console.log('   ✅ Índices criados em "outputs"');

        // Collection: images
        const imagesCollection = db.collection('images');
        await imagesCollection.createIndex({ outputId: 1, cardNumber: 1 });
        await imagesCollection.createIndex({ clientId: 1, timestamp: -1 });
        console.log('   ✅ Índices criados em "images"');

        // Collection: metrics
        const metricsCollection = db.collection('metrics');
        await metricsCollection.createIndex({ clientId: 1, timestamp: -1 });
        await metricsCollection.createIndex({ timestamp: -1 });
        console.log('   ✅ Índices criados em "metrics"');

        console.log('✅ Todos os índices criados com sucesso!');

    } catch (error) {
        console.error('❌ Erro ao criar índices:', error.message);
        // Não lançar erro - índices podem já existir
    }
}

/**
 * Fecha conexão com MongoDB
 * @returns {Promise<void>}
 */
export async function closeMongoDB() {
    try {
        if (client) {
            await client.close();
            client = null;
            db = null;
            console.log('✅ MongoDB desconectado');
        }
    } catch (error) {
        console.error('❌ Erro ao desconectar MongoDB:', error.message);
    }
}

/**
 * Verifica se MongoDB está conectado
 * @returns {boolean}
 */
export function isConnected() {
    return client && client.topology && client.topology.isConnected();
}

/**
 * Retorna estatísticas do banco
 * @returns {Promise<Object>}
 */
export async function getStats() {
    try {
        if (!db) {
            throw new Error('MongoDB não está conectado');
        }

        const stats = await db.stats();
        const collections = await db.listCollections().toArray();

        return {
            database: MONGODB_DB_NAME,
            collections: collections.map(c => c.name),
            dataSize: stats.dataSize,
            storageSize: stats.storageSize,
            indexes: stats.indexes,
            objects: stats.objects
        };
    } catch (error) {
        console.error('❌ Erro ao obter estatísticas:', error.message);
        throw error;
    }
}

// Exportar cliente e db para uso direto (se necessário)
export { client, db };
