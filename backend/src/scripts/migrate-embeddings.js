#!/usr/bin/env node

import memoryService from '../services/taila-memory.service.js';
import embeddingService from '../services/taila-embedding.service.js';

/**
 * TAILA ASI - Embedding Migration Script
 * 
 * Migra memórias existentes sem embeddings para incluir vetores semânticos
 * Permite busca inteligente no sistema de memória
 */

async function migrateEmbeddings() {
    console.log('🚀 TAILA ASI - Migração de Embeddings\n');
    console.log('Processando memórias existentes...\n');

    try {
        await memoryService.initialize();

        const stats = {
            total: 0,
            processed: 0,
            failed: 0,
            cost: 0
        };

        // Process each collection
        const collections = ['conversations', 'codeChanges', 'decisions', 'docs'];

        for (const collectionName of collections) {
            console.log(`📂 Processando collection: ${collectionName}`);

            const collection = memoryService.collections[collectionName];
            const allMemories = await collection.get();

            if (allMemories.ids.length === 0) {
                console.log(`   ⚠️  Nenhuma memória encontrada\n`);
                continue;
            }

            console.log(`   📊 ${allMemories.ids.length} memórias encontradas`);
            stats.total += allMemories.ids.length;

            // Process each memory
            for (let i = 0; i < allMemories.ids.length; i++) {
                const id = allMemories.ids[i];
                const document = allMemories.documents[i];
                const metadata = allMemories.metadatas[i];

                try {
                    // Generate embedding
                    const embedding = await embeddingService.generateEmbedding(document);

                    // Delete old entry
                    await collection.delete({ ids: [id] });

                    // Re-add with embedding
                    await collection.add({
                        ids: [id],
                        embeddings: [embedding],
                        documents: [document],
                        metadatas: [metadata]
                    });

                    stats.processed++;
                    console.log(`   ✅ ${id} - embedding gerado`);

                } catch (error) {
                    stats.failed++;
                    console.error(`   ❌ ${id} - falha: ${error.message}`);
                }
            }

            console.log('');
        }

        // Get final stats
        const embeddingStats = embeddingService.getEmbeddingStats();
        stats.cost = embeddingStats.totalCost;

        // Summary
        console.log('═══════════════════════════════════════');
        console.log('📊 RESUMO DA MIGRAÇÃO\n');
        console.log(`Total de memórias: ${stats.total}`);
        console.log(`✅ Processadas: ${stats.processed}`);
        console.log(`❌ Falhas: ${stats.failed}`);
        console.log(`💰 Custo total: $${stats.cost.toFixed(6)}`);
        console.log(`🧠 Embeddings gerados: ${embeddingStats.totalEmbeddings}`);
        console.log(`📝 Tokens processados: ${embeddingStats.totalTokens.toLocaleString()}`);
        console.log('═══════════════════════════════════════\n');

        if (stats.processed > 0) {
            console.log('✅ Migração concluída com sucesso!');
            console.log('🔍 Sistema de busca semântica agora está operacional.\n');
        }

    } catch (error) {
        console.error('❌ Erro fatal na migração:', error);
        process.exit(1);
    }
}

// Run migration
migrateEmbeddings();
