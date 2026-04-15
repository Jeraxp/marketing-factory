import { generatePENSE } from './dunner.service.js';
import { generateTVID } from './taskelangelo.service.js';
import nexusSOService from './nexusSO.service.js';
// BILLING: Dedução de Task Coins é feita EXCLUSIVAMENTE em orchestrator.routes.js
// Removido import duplicado que causava cobrança 2x
import fs from 'fs/promises';
import path from 'path';

/**
 * ORQUESTRAÇÃO SIMPLIFICADA DA ALCATEIA IAHT™ v3.0
 * 
 * Arquitetura Otimizada (SEM FLUXEN):
 * 1. Dunner → P.E.N.S.E. (Estrategista)
 * 2. Taskelangelo → TVID + Prompts (Designer)
 * 3. Nexus → Imagens + Chatbot + Formatação (Gerenciador All-in-One)
 * 
 * NEXUS absorveu as funções da Fluxen (chatbot) para reduzir latência e custo.
 * 
 * Task Coins: Dedução ANTES da execução. Sem saldo = sem Simbiose.
 * 
 * @param {Object} taskMapping - 11 inputs do Task Mapping
 * @param {string} [userId] - ID do usuário (para dedução de Task Coins)
 * @returns {Promise<Object>} - Pacote completo formatado para frontend
 */
export async function orchestrateAlcateia(taskMapping, userId) {
    const startTime = Date.now();

    try {
        console.log('🐺 ========================================');
        console.log('🐺 ORQUESTRAÇÃO COMPLETA v3.1');
        console.log('🐺 Dunner → Taskelangelo → Nexus (All-in-One + Task Pages)');
        console.log('🐺 ========================================\n');

        console.log(`📊 Cliente: ${taskMapping.nome_empresa}`);
        console.log(`🎯 Segmento: ${taskMapping.segmento}\n`);

        // BILLING NOTE: Dedução de Task Coins é feita na rota (orchestrator.routes.js)
        // ANTES de chamar esta função. Aqui apenas logamos para rastreabilidade.
        if (userId) {
            console.log(`💰 Orquestração para user ${userId} (billing já processado na rota)`);
        } else {
            console.log('⚠️ userId não fornecido — execução admin/debug\n');
        }

        // Gerar client ID único ou usar existente
        const clientId = taskMapping.clientId || `${taskMapping.nome_empresa.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;

        // FASE 0: Persistência dos Inputs (Taskmapping) - "O Carvão do Diamante"
        try {
            const inputsDir = path.resolve('./resultados_simbiose/nexus_made/inputs');
            await fs.mkdir(inputsDir, { recursive: true });

            const inputsFile = path.join(inputsDir, `${clientId}-inputs.json`);
            await fs.writeFile(inputsFile, JSON.stringify(taskMapping, null, 2));
            console.log(`💎 Inputs salvos em: ${inputsFile}\n`);
        } catch (e) {
            console.warn("⚠️ Falha ao salvar inputs brutos:", e.message);
        }

        // FASE 1: DUNNER (Estrategista)
        console.log('⚡ FASE 1: Invocando Dunner (Estrategista)...');
        const dunnerStart = Date.now();

        const penseResult = await generatePENSE(taskMapping);

        const dunnerTime = ((Date.now() - dunnerStart) / 1000).toFixed(2);
        console.log(`✅ P.E.N.S.E. gerado em ${dunnerTime}s\n`);

        // FASE 2: TASKELANGELO (Designer)
        console.log('🎨 FASE 2: Invocando Taskelangelo (Designer)...');
        const taskelangeloStart = Date.now();

        const tvidResult = await generateTVID(penseResult);

        const taskelangeloTime = ((Date.now() - taskelangeloStart) / 1000).toFixed(2);
        console.log(`✅ TVID com prompts gerado em ${taskelangeloTime}s\n`);

        // FASE 3: NEXUS (Gerenciador All-in-One)
        console.log('🎯 FASE 3: Invocando Nexus (Gerenciador All-in-One)...');
        console.log('   - Gera imagens via DALL-E');
        console.log('   - Cria chatbot (absorveu Fluxen)');
        console.log('   - Formata outputs para frontend\n');

        const nexusStart = Date.now();

        const nexusResult = await nexusSOService.finalizePackage(
            penseResult,
            tvidResult,
            clientId
        );

        const nexusTime = ((Date.now() - nexusStart) / 1000).toFixed(2);
        const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);

        // RESULTADO FINAL
        console.log('\n🎉 ========================================');
        console.log('🎉 ALCATEIA COMPLETA v3.0!');
        console.log('🎉 ========================================\n');

        console.log(`⏱️  Tempo total: ${totalTime}s`);
        console.log(`   - Dunner (Estrategista): ${dunnerTime}s`);
        console.log(`   - Taskelangelo (Designer): ${taskelangeloTime}s`);
        console.log(`   - Nexus (All-in-One): ${nexusTime}s\n`);

        // Calcular métricas
        const imagesGenerated = nexusResult.metadata?.imagesGenerated || 0;
        const imagesCost = nexusResult.package?.images?.totalCost || 0;
        const agentsCost = 0.10; // Dunner + Taskelangelo (sem Fluxen = -$0.02)
        const totalCost = agentsCost + imagesCost;

        // Billing já logado pela rota
        console.log(`🎯 Cliente: ${taskMapping.nome_empresa}`);
        console.log(`📦 Pacote completo pronto para frontend!\n`);

        return {
            success: true,

            // Dados do cliente
            cliente: {
                id: clientId,
                nome_empresa: taskMapping.nome_empresa,
                segmento: taskMapping.segmento
            },

            // OUTPUTS FORMATADOS PARA FRONTEND (estrutura limpa)
            frontend: {
                pense: nexusResult.pense,
                tvid: nexusResult.tvid,
                chatbot: nexusResult.chatbot,
                task_pages: nexusResult.task_pages,
                images: nexusResult.images, // CRITICAL: Array de imagens para o frontend
                creative_pack: nexusResult.creative_pack // Se existir
            },

            // Métricas
            metricas: {
                tempo_total: totalTime,
                tempo_dunner: dunnerTime,
                tempo_taskelangelo: taskelangeloTime,
                tempo_nexus: nexusTime,
                custo_estimado: parseFloat(totalCost.toFixed(3)),
                custo_agentes: parseFloat(agentsCost.toFixed(2)),
                custo_imagens: parseFloat(imagesCost.toFixed(3)),
                imagens_geradas: imagesGenerated,
                chatbot_gerado: nexusResult.chatbot?.data?.chatbot_config ? true : false,
                task_pages_gerada: Boolean(nexusResult.task_pages?.data?.public_url || nexusResult.task_pages?.data?.publicUrl),
                agentes_usados: ['Dunner', 'Taskelangelo', 'Nexus'],
                versao: '3.0'
            },

            // Pacote completo (para debug/log)
            package: nexusResult,

            timestamp: new Date().toISOString()
        };

    } catch (error) {
        console.error('\n❌ ========================================');
        console.error('❌ ERRO NA ORQUESTRAÇÃO');
        console.error('❌ ========================================\n');
        console.error(error);
        throw error;
    }
}
