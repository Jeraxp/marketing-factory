import mongodbService from './mongodb.service.js';

/**
 * Task Weapons Service
 * 
 * Busca outputs e imagens do MongoDB e monta resposta para frontend
 * Associa imagens com copys dos cards
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-19
 */

class TaskWeaponsService {
    /**
     * Busca Task Weapons completo (P.E.N.S.E. + TVID + Cards com imagens)
     * @param {string} outputId - ID do output
     * @returns {Promise<Object>} Task Weapons completo
     */
    async getTaskWeapons(outputId) {
        try {
            console.log(`🎯 Task Weapons: Buscando output ${outputId}...`);

            // 1. Buscar output do MongoDB
            const output = await mongodbService.getOutputById(outputId);
            if (!output) {
                throw new Error(`Output não encontrado: ${outputId}`);
            }

            // 2. Buscar imagens do MongoDB
            const images = await mongodbService.getImagesByOutput(outputId);
            console.log(`   📸 ${images.length} imagens encontradas`);

            // 3. Associar imagens com copys
            const cards = this.associateImagesWithCopys(images, output.criativos?.cards || []);

            // 4. Montar resposta
            const taskWeapons = {
                pense: output.userPense || null,
                tvid: output.tvid || null,
                cards: cards,
                metadata: {
                    outputId: output._id.toString(),
                    clientId: output.clientId,
                    timestamp: output.timestamp,
                    totalCards: cards.length,
                    cardsWithImages: cards.filter(c => c.imageUrl).length
                }
            };

            console.log(`✅ Task Weapons montado: ${cards.length} cards`);
            return taskWeapons;

        } catch (error) {
            console.error('❌ Erro ao buscar Task Weapons:', error.message);
            throw error;
        }
    }

    /**
     * Associa imagens com copys dos cards
     * @param {Array} images - Imagens do MongoDB
     * @param {Array} criativos - Copys dos cards
     * @returns {Array} Cards com imagem + copy
     */
    associateImagesWithCopys(images, criativos) {
        const cards = [];

        // Criar mapa de imagens por cardNumber
        const imageMap = new Map();
        images.forEach(img => {
            imageMap.set(img.cardNumber, img);
        });

        // Associar cada criativo com sua imagem
        criativos.forEach((criativo, index) => {
            const cardNumber = criativo.id || (index + 1);
            const image = imageMap.get(cardNumber);

            cards.push({
                cardNumber,
                nome: criativo.nome || `Card ${cardNumber}`,
                headline: criativo.headline || '',
                legenda: criativo.legenda || '',
                imageUrl: image ? `/api/nexus/images/${image._id}` : null,
                imageBase64: image?.imageBase64 || null, // Opcional: retornar base64
                imagePath: image?.imagePath || null,
                hasImage: !!image,
                metadata: {
                    prompt: image?.prompt || null,
                    generatedAt: image?.timestamp || null
                }
            });
        });

        // Se não houver criativos mas houver imagens, criar cards básicos
        if (criativos.length === 0 && images.length > 0) {
            images.forEach(img => {
                if (img.cardNumber > 0) { // Ignorar avatar (cardNumber = 0)
                    cards.push({
                        cardNumber: img.cardNumber,
                        nome: `Card ${img.cardNumber}`,
                        headline: '',
                        legenda: '',
                        imageUrl: `/api/nexus/images/${img._id}`,
                        imageBase64: img.imageBase64 || null,
                        imagePath: img.imagePath || null,
                        hasImage: true,
                        metadata: {
                            prompt: img.prompt || null,
                            generatedAt: img.timestamp || null
                        }
                    });
                }
            });
        }

        return cards.sort((a, b) => a.cardNumber - b.cardNumber);
    }

    /**
     * Busca apenas cards (sem P.E.N.S.E. e TVID)
     * @param {string} outputId - ID do output
     * @returns {Promise<Array>} Array de cards
     */
    async getCards(outputId) {
        try {
            const taskWeapons = await this.getTaskWeapons(outputId);
            return taskWeapons.cards;
        } catch (error) {
            console.error('❌ Erro ao buscar cards:', error.message);
            throw error;
        }
    }

    /**
     * Busca card específico
     * @param {string} outputId - ID do output
     * @param {number} cardNumber - Número do card (1-4)
     * @returns {Promise<Object>} Card específico
     */
    async getCard(outputId, cardNumber) {
        try {
            const cards = await this.getCards(outputId);
            const card = cards.find(c => c.cardNumber === cardNumber);

            if (!card) {
                throw new Error(`Card ${cardNumber} não encontrado`);
            }

            return card;
        } catch (error) {
            console.error('❌ Erro ao buscar card:', error.message);
            throw error;
        }
    }

    /**
     * Busca outputs recentes de um cliente
     * @param {string} clientId - ID do cliente
     * @param {number} limit - Limite de outputs
     * @returns {Promise<Array>} Array de outputs resumidos
     */
    async getClientOutputs(clientId, limit = 10) {
        try {
            console.log(`📋 Buscando outputs do cliente ${clientId}...`);

            const outputs = await mongodbService.getOutputsByClient(clientId, { limit });

            // Resumir outputs (sem dados completos)
            const summary = outputs.map(output => ({
                outputId: output._id.toString(),
                timestamp: output.timestamp,
                nomeEmpresa: output.simbiose?.cliente?.nome_empresa || 'Cliente',
                segmento: output.simbiose?.cliente?.segmento || 'Segmento',
                hasImages: output.imageIds && output.imageIds.length > 0,
                imageCount: output.imageIds?.length || 0,
                qualityScore: output.nexusAnalysis?.quality_monitoring?.score_geral || null
            }));

            console.log(`✅ ${summary.length} outputs encontrados`);
            return summary;

        } catch (error) {
            console.error('❌ Erro ao buscar outputs do cliente:', error.message);
            throw error;
        }
    }
}

// Export singleton instance
const taskWeaponsService = new TaskWeaponsService();
export default taskWeaponsService;
