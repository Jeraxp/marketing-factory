import express from 'express';
import { nexus } from '../services/nexus.service.js';
import nexusSOService from '../services/nexusSO.service.js';
import taskWeaponsService from '../services/task-weapons.service.js';
import mongodbService from '../services/mongodb.service.js';
import { ObjectId } from 'mongodb';

/**
 * NEXUS SO Routes - HIGH LEVEL APIs
 * 
 * Endpoints:
 * - POST /api/nexus/orchestrate - Orquestração completa
 * - GET /api/nexus/task-weapons/:outputId - Task Weapons completo
 * - GET /api/nexus/images/:imageId - Retorna imagem
 * - GET /api/nexus/outputs/:clientId - Lista outputs do cliente
 * - GET /api/nexus/insights - Insights do NEXUS SO
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-19
 */

const router = express.Router();

/**
 * POST /api/nexus/orchestrate
 * Orquestração completa: NEXUS Determinístico + NEXUS SO + MongoDB
 */
router.post('/orchestrate', async (req, res) => {
    try {
        const { simbiose, clientId } = req.body;

        // Validação
        if (!simbiose) {
            return res.status(400).json({
                success: false,
                error: {
                    type: 'VALIDATION_ERROR',
                    message: 'simbiose é obrigatório'
                }
            });
        }

        if (!clientId) {
            return res.status(400).json({
                success: false,
                error: {
                    type: 'VALIDATION_ERROR',
                    message: 'clientId é obrigatório'
                }
            });
        }

        console.log(`\n🎯 API: Orquestrando para cliente ${clientId}...`);

        // Orquestrar via NEXUS
        const result = await nexus.distribute(simbiose, clientId);

        res.json({
            success: true,
            outputId: result.outputId,
            analysis: result.nexusAnalysis?.analysis || null,
            qualityScore: result.nexusAnalysis?.quality_monitoring?.score_geral || null,
            metadata: result.metadata
        });

    } catch (error) {
        console.error('❌ API: Erro na orquestração:', error);
        res.status(500).json({
            success: false,
            error: {
                type: 'ORCHESTRATION_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/task-weapons/:outputId
 * Busca Task Weapons completo (P.E.N.S.E. + TVID + Cards com imagens)
 */
router.get('/task-weapons/:outputId', async (req, res) => {
    try {
        const { outputId } = req.params;

        // Validar ObjectId
        if (!ObjectId.isValid(outputId)) {
            return res.status(400).json({
                success: false,
                error: {
                    type: 'VALIDATION_ERROR',
                    message: 'outputId inválido'
                }
            });
        }

        console.log(`\n🎯 API: Buscando Task Weapons ${outputId}...`);

        const taskWeapons = await taskWeaponsService.getTaskWeapons(outputId);

        res.json({
            success: true,
            taskWeapons
        });

    } catch (error) {
        console.error('❌ API: Erro ao buscar Task Weapons:', error);

        if (error.message.includes('não encontrado')) {
            return res.status(404).json({
                success: false,
                error: {
                    type: 'NOT_FOUND',
                    message: error.message
                }
            });
        }

        res.status(500).json({
            success: false,
            error: {
                type: 'DATABASE_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/images/:imageId
 * Retorna imagem específica (binary PNG ou JSON com base64)
 */
router.get('/images/:imageId', async (req, res) => {
    try {
        const { imageId } = req.params;
        const { format = 'binary' } = req.query; // binary ou json

        // Validar ObjectId
        if (!ObjectId.isValid(imageId)) {
            return res.status(400).json({
                success: false,
                error: {
                    type: 'VALIDATION_ERROR',
                    message: 'imageId inválido'
                }
            });
        }

        console.log(`\n🖼️ API: Buscando imagem ${imageId}...`);

        const image = await mongodbService.getImageById(imageId);

        if (!image) {
            return res.status(404).json({
                success: false,
                error: {
                    type: 'NOT_FOUND',
                    message: 'Imagem não encontrada'
                }
            });
        }

        // Retornar como binary (PNG)
        if (format === 'binary' && image.imageBase64) {
            const buffer = Buffer.from(image.imageBase64, 'base64');
            res.set('Content-Type', 'image/png');
            res.set('Content-Length', buffer.length);
            res.set('Cache-Control', 'public, max-age=31536000'); // Cache 1 ano
            return res.send(buffer);
        }

        // Retornar como JSON
        res.json({
            success: true,
            image: {
                imageId: image._id.toString(),
                cardNumber: image.cardNumber,
                imageBase64: image.imageBase64,
                imagePath: image.imagePath,
                prompt: image.prompt,
                metadata: image.metadata
            }
        });

    } catch (error) {
        console.error('❌ API: Erro ao buscar imagem:', error);
        res.status(500).json({
            success: false,
            error: {
                type: 'DATABASE_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/outputs/:clientId
 * Lista outputs de um cliente
 */
router.get('/outputs/:clientId', async (req, res) => {
    try {
        const { clientId } = req.params;
        const { limit = 10, skip = 0 } = req.query;

        console.log(`\n📋 API: Listando outputs do cliente ${clientId}...`);

        const outputs = await taskWeaponsService.getClientOutputs(
            clientId,
            parseInt(limit)
        );

        res.json({
            success: true,
            total: outputs.length,
            outputs
        });

    } catch (error) {
        console.error('❌ API: Erro ao listar outputs:', error);
        res.status(500).json({
            success: false,
            error: {
                type: 'DATABASE_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/output/:outputId
 * Busca output específico (completo)
 */
router.get('/output/:outputId', async (req, res) => {
    try {
        const { outputId } = req.params;

        // Validar ObjectId
        if (!ObjectId.isValid(outputId)) {
            return res.status(400).json({
                success: false,
                error: {
                    type: 'VALIDATION_ERROR',
                    message: 'outputId inválido'
                }
            });
        }

        console.log(`\n📄 API: Buscando output ${outputId}...`);

        const output = await mongodbService.getOutputById(outputId);

        if (!output) {
            return res.status(404).json({
                success: false,
                error: {
                    type: 'NOT_FOUND',
                    message: 'Output não encontrado'
                }
            });
        }

        res.json({
            success: true,
            output: {
                outputId: output._id.toString(),
                clientId: output.clientId,
                timestamp: output.timestamp,
                simbiose: output.simbiose,
                userPense: output.userPense,
                criativos: output.criativos,
                tvid: output.tvid,
                nexusAnalysis: output.nexusAnalysis,
                metadata: output.metadata
            }
        });

    } catch (error) {
        console.error('❌ API: Erro ao buscar output:', error);
        res.status(500).json({
            success: false,
            error: {
                type: 'DATABASE_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/insights
 * Busca insights do NEXUS SO
 */
router.get('/insights', async (req, res) => {
    try {
        const { clientId } = req.query;

        console.log(`\n💡 API: Gerando insights${clientId ? ` para ${clientId}` : ' gerais'}...`);

        const insights = await nexusSOService.generateInsights(clientId || null);

        res.json({
            success: true,
            insights: insights.insights || insights
        });

    } catch (error) {
        console.error('❌ API: Erro ao gerar insights:', error);
        res.status(500).json({
            success: false,
            error: {
                type: 'GPT5_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/stats
 * Estatísticas do NEXUS SO
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = nexusSOService.getStats();

        res.json({
            success: true,
            stats
        });

    } catch (error) {
        console.error('❌ API: Erro ao buscar stats:', error);
        res.status(500).json({
            success: false,
            error: {
                type: 'INTERNAL_ERROR',
                message: error.message
            }
        });
    }
});

/**
 * GET /api/nexus/health
 * Health check
 */
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'NEXUS SO',
        status: 'online',
        version: '2.0',
        timestamp: new Date().toISOString()
    });
});

export default router;
