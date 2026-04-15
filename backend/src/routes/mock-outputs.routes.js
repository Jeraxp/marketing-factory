import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { transformDunnerToPenseEmbed } from '../utils/penseTransformer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/**
 * 🧪 ENDPOINT MOCK PARA TESTE DE EMBEDDING
 * 
 * Retorna os JSONs de exemplo (PENSE-USER.json e TVID-USER.json)
 * já transformados para o formato esperado pelo frontend
 */
// Retorna os dados do JSON de debug já existente (Tech Solutions)
router.post('/generate-mock-outputs', async (req, res) => {
    try {
        console.log('🧪 [MOCK] Lendo output de debug...');

        const debugPath = path.join(process.cwd(), 'resultado-tech-solutions-debug.json');

        if (!fs.existsSync(debugPath)) {
            throw new Error("Arquivo de debug não encontrado: " + debugPath);
        }

        const debugRaw = fs.readFileSync(debugPath, 'utf-8');
        const debugJson = JSON.parse(debugRaw);

        console.log('✅ [MOCK] JSON carregado com sucesso');

        // Retorna o JSON inteiro. O frontend (transformer) sabe lidar com a estrutura profunda.
        res.json({
            success: true,
            data: debugJson
        });

        console.log('🎉 [MOCK] Payload enviado para o frontend');

    } catch (error) {
        console.error('❌ [MOCK] Erro:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

export default router;
