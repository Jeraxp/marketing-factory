import express from 'express';
import { generatePENSE } from '../services/dunner.service.js';

const router = express.Router();

router.post('/generate-pense', async (req, res) => {
    try {
        // Aceita tanto formato direto quanto dentro de taskMapping
        const body = req.body.taskMapping || req.body;

        const inputs = {
            historiaNegocio: body.historia_negocio || body.historiaNegocio,
            dorOriginalValidada: body.dor_original_validada || body.dorOriginalValidada,
            sonhoGrande: body.sonho_grande || body.sonhoGrande,
            falhaMercado: body.falha_mercado || body.falhaMercado,
            filtroOuro: body.filtro_ouro || body.filtroOuro,
            barreiras: body.barreiras,
            sinaisCompra: body.sinais_compra || body.sinaisCompra,
            edPromessa: body.ed_promessa || body.edPromessa,
            edMecanismo: body.ed_mecanismo || body.edMecanismo,
            kpiSucesso: body.kpi_sucesso || body.kpiSucesso,
            objecaoPrincipal: body.objecao_principal || body.objecaoPrincipal
        };

        const result = await generatePENSE(inputs);
        res.json(result);
    } catch (error) {
        console.error('Erro na rota /generate-pense:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

router.get('/health', (req, res) => {
    res.json({ status: 'ok', agent: 'DUNNER_ALFA' });
});

export default router;
