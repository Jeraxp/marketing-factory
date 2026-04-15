import { ObjectId } from 'mongodb';
import { getCollection } from '../config/mongodb.js';

/**
 * MongoDB Service
 * 
 * Gerencia operações CRUD para outputs, images e metrics
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-19
 */

class MongoDBService {
    /**
     * Salva output completo
     * @param {Object} output - Output gerado
     * @returns {Promise<string>} outputId
     */
    async saveOutput(output) {
        try {
            const collection = getCollection('outputs');

            const document = {
                clientId: output.clientId,
                timestamp: new Date(),
                simbiose: output.simbiose || null,
                userPense: output.userPense || null,
                criativos: output.criativos || null,
                tvidInput: output.tvidInput || null,
                fluxenInput: output.fluxenInput || null,
                tvid: output.tvid || null,
                nexusAnalysis: output.nexusAnalysis || null,
                metadata: output.metadata || {}
            };

            const result = await collection.insertOne(document);

            console.log(`💾 Output salvo: ${result.insertedId}`);
            return result.insertedId.toString();

        } catch (error) {
            console.error('❌ Erro ao salvar output:', error.message);
            throw error;
        }
    }

    /**
     * Busca outputs por clientId
     * @param {string} clientId - ID do cliente
     * @param {Object} options - Opções de paginação/filtro
     * @returns {Promise<Array>} Array de outputs
     */
    async getOutputsByClient(clientId, options = {}) {
        try {
            const collection = getCollection('outputs');

            const {
                limit = 10,
                skip = 0,
                sort = { timestamp: -1 }
            } = options;

            const outputs = await collection
                .find({ clientId })
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .toArray();

            console.log(`📋 Encontrados ${outputs.length} outputs para cliente ${clientId}`);
            return outputs;

        } catch (error) {
            console.error('❌ Erro ao buscar outputs:', error.message);
            throw error;
        }
    }

    /**
     * Busca output por ID
     * @param {string} outputId - ID do output
     * @returns {Promise<Object|null>} Output completo ou null
     */
    async getOutputById(outputId) {
        try {
            const collection = getCollection('outputs');

            const output = await collection.findOne({
                _id: new ObjectId(outputId)
            });

            if (!output) {
                console.log(`⚠️ Output não encontrado: ${outputId}`);
                return null;
            }

            console.log(`📄 Output encontrado: ${outputId}`);
            return output;

        } catch (error) {
            console.error('❌ Erro ao buscar output:', error.message);
            throw error;
        }
    }

    /**
     * Salva imagem
     * @param {Object} image - Imagem + metadata
     * @returns {Promise<string>} imageId
     */
    async saveImage(image) {
        try {
            const collection = getCollection('images');

            // Decidir storage baseado no tamanho
            const imageSize = image.imageBase64 ? image.imageBase64.length : 0;
            const useFSStorage = imageSize > 1048576; // > 1MB

            const document = {
                clientId: image.clientId,
                outputId: new ObjectId(image.outputId),
                cardNumber: image.cardNumber,
                timestamp: new Date(),

                // Storage híbrido
                imageBase64: useFSStorage ? null : image.imageBase64,
                imagePath: image.imagePath || null,
                useFileSystem: useFSStorage,

                // Metadata
                prompt: image.prompt || '',
                metadata: image.metadata || {}
            };

            const result = await collection.insertOne(document);

            console.log(`🖼️ Imagem salva: ${result.insertedId} (${useFSStorage ? 'filesystem' : 'base64'})`);
            return result.insertedId.toString();

        } catch (error) {
            console.error('❌ Erro ao salvar imagem:', error.message);
            throw error;
        }
    }

    /**
     * Busca imagens por outputId
     * @param {string} outputId - ID do output
     * @returns {Promise<Array>} Array de imagens
     */
    async getImagesByOutput(outputId) {
        try {
            const collection = getCollection('images');

            const images = await collection
                .find({ outputId: new ObjectId(outputId) })
                .sort({ cardNumber: 1 })
                .toArray();

            console.log(`🖼️ Encontradas ${images.length} imagens para output ${outputId}`);
            return images;

        } catch (error) {
            console.error('❌ Erro ao buscar imagens:', error.message);
            throw error;
        }
    }

    /**
     * Busca imagem por ID
     * @param {string} imageId - ID da imagem
     * @returns {Promise<Object|null>} Imagem ou null
     */
    async getImageById(imageId) {
        try {
            const collection = getCollection('images');

            const image = await collection.findOne({
                _id: new ObjectId(imageId)
            });

            if (!image) {
                console.log(`⚠️ Imagem não encontrada: ${imageId}`);
                return null;
            }

            console.log(`🖼️ Imagem encontrada: ${imageId}`);
            return image;

        } catch (error) {
            console.error('❌ Erro ao buscar imagem:', error.message);
            throw error;
        }
    }

    /**
     * Salva métricas
     * @param {Object} metrics - Métricas de performance
     * @returns {Promise<string>} metricId
     */
    async saveMetrics(metrics) {
        try {
            const collection = getCollection('metrics');

            const document = {
                clientId: metrics.clientId,
                outputId: new ObjectId(metrics.outputId),
                timestamp: new Date(),
                performance: metrics.performance || {},
                costs: metrics.costs || {},
                tokens: metrics.tokens || {},
                quality: metrics.quality || {}
            };

            const result = await collection.insertOne(document);

            console.log(`📊 Métricas salvas: ${result.insertedId}`);
            return result.insertedId.toString();

        } catch (error) {
            console.error('❌ Erro ao salvar métricas:', error.message);
            throw error;
        }
    }

    /**
     * Busca métricas por clientId
     * @param {string} clientId - ID do cliente
     * @param {Object} options - Opções de paginação/filtro
     * @returns {Promise<Array>} Array de métricas
     */
    async getMetricsByClient(clientId, options = {}) {
        try {
            const collection = getCollection('metrics');

            const {
                limit = 10,
                skip = 0,
                sort = { timestamp: -1 }
            } = options;

            const metrics = await collection
                .find({ clientId })
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .toArray();

            console.log(`📊 Encontradas ${metrics.length} métricas para cliente ${clientId}`);
            return metrics;

        } catch (error) {
            console.error('❌ Erro ao buscar métricas:', error.message);
            throw error;
        }
    }

    /**
     * Conta total de outputs por cliente
     * @param {string} clientId - ID do cliente
     * @returns {Promise<number>} Total de outputs
     */
    async countOutputsByClient(clientId) {
        try {
            const collection = getCollection('outputs');
            const count = await collection.countDocuments({ clientId });
            return count;
        } catch (error) {
            console.error('❌ Erro ao contar outputs:', error.message);
            throw error;
        }
    }

    /**
     * Deleta outputs antigos (> X dias)
     * @param {number} days - Dias de retenção
     * @returns {Promise<number>} Número de outputs deletados
     */
    async deleteOldOutputs(days = 90) {
        try {
            const collection = getCollection('outputs');
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - days);

            const result = await collection.deleteMany({
                timestamp: { $lt: cutoffDate }
            });

            console.log(`🗑️ ${result.deletedCount} outputs antigos deletados (> ${days} dias)`);
            return result.deletedCount;

        } catch (error) {
            console.error('❌ Erro ao deletar outputs antigos:', error.message);
            throw error;
        }
    }
}

// Export singleton instance
const mongodbService = new MongoDBService();
export default mongodbService;
