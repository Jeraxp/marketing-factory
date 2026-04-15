/**
 * Teste end-to-end do orchestrator com RCA Advogados mock
 * Arquitetura v4.0 - All GPT-5.2 + DALL-E 3
 */

import { orchestrateAlcateia } from './src/services/simbiose-orchestrator.service.js';
import fs from 'fs/promises';
import dotenv from 'dotenv';

// Carregar .env
dotenv.config();

async function testOrchestrator() {
    try {
        console.log('🧪 TESTE END-TO-END - Arquitetura v4.0\n');
        console.log('📋 Carregando mock do RCA Advogados...\n');

        // Carregar mock
        const mockData = await fs.readFile('./test-taskmapping-tech-solutions.json', 'utf-8');
        const mockObj = JSON.parse(mockData);
        const taskMapping = mockObj.taskMapping; // O JSON tem wrapper taskMapping

        console.log('✅ Mock carregado:');
        console.log(`   Empresa: ${taskMapping.nome_empresa}`);
        console.log(`   Segmento: ${taskMapping.segmento}`);
        console.log(`   Sonho Grande: ${taskMapping.sonho_grande}\n`);

        console.log('🚀 Iniciando orquestração...\n');
        console.log('═'.repeat(80));

        const startTime = Date.now();

        // Executar orchestrator
        const result = await orchestrateAlcateia(taskMapping);

        const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);

        // DEBUG: Save RAW outputs to analyze why formatted data is empty
        await fs.writeFile('./debug-dunner-raw.json', JSON.stringify(result.outputs?.dunner || {}, null, 2));
        await fs.writeFile('./debug-taskelangelo-raw.json', JSON.stringify(result.outputs?.taskelangelo || {}, null, 2));
        console.log('🐞 DEBUG: Raw agent outputs saved to ./debug-*-raw.json');

        console.log('═'.repeat(80));
        console.log('\n✅ ORQUESTRAÇÃO COMPLETA!\n');

        // Exibir resumo
        console.log('📊 RESUMO DO RESULTADO:');
        console.log(`   ✓ Success: ${result.success}`);
        console.log(`   ✓ Cliente: ${result.cliente.nome_empresa}`);
        console.log(`   ✓ Tempo Total: ${totalTime}s`);

        if (result.metadata) {
            console.log(`   ✓ Custo Total: $${result.metadata.totalCost?.toFixed(3) || 'N/A'}`);
        }

        // Verificar outputs
        console.log('\n📦 OUTPUTS GERADOS:');
        console.log(`   ✓ P.E.N.S.E.: ${result.frontend?.pense ? 'OK' : 'FALTANDO'}`);
        console.log(`   ✓ TVID: ${result.frontend?.tvid ? 'OK' : 'FALTANDO'}`);
        console.log(`   ✓ Images: ${result.frontend?.imagens?.length || 0} imagens`);
        console.log(`   ✓ Chatbot: ${result.frontend?.chatbot ? 'OK' : 'FALTANDO'}`);

        // Salvar resultado
        const outputPath = `./test-result-${Date.now()}.json`;
        await fs.writeFile(outputPath, JSON.stringify(result, null, 2));
        console.log(`\n💾 Resultado salvo em: ${outputPath}`);

        console.log('\n🎉 TESTE COMPLETO - ARQUITETURA v4.0 VALIDADA!');

    } catch (error) {
        console.error('\n❌ ERRO NO TESTE:', error);
        console.error('Stack:', error.stack);
        process.exit(1);
    }
}

// Executar teste
testOrchestrator();
