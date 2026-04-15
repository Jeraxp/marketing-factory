import express from 'express';
import { generateTVID } from '../services/taskelangelo.service.js';
import fs from 'fs';
import path from 'path';

const router = express.Router();

/**
 * POST /api/taskelangelo/generate-tvid
 * Gera o Task Visual ID a partir do P.E.N.S.E.
 */
router.post('/generate-tvid', async (req, res) => {
    try {
        const { pense } = req.body;

        // Validação básica
        if (!pense) {
            return res.status(400).json({
                success: false,
                error: 'P.E.N.S.E. é obrigatório no body'
            });
        }

        console.log('🎨 Requisição recebida para gerar TVID');

        // Gerar TVID
        const result = await generateTVID(pense);

        // Salvar TVID em arquivo (opcional, para debug)
        const outputPath = path.join(process.cwd(), `tvid-output-${Date.now()}.json`);
        fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
        console.log(`💾 TVID salvo em: ${outputPath}`);

        res.json(result);

    } catch (error) {
        console.error('❌ Erro na rota /generate-tvid:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/taskelangelo/health
 * Health check do Taskelangelo
 */
router.get('/health', (req, res) => {
    res.json({
        success: true,
        agent: 'TASKELANGELO',
        status: 'online',
        message: 'Arquiteto Visual pronto para forjar',
        timestamp: new Date().toISOString()
    });
});

export default router;
