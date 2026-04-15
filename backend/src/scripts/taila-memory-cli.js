#!/usr/bin/env node

import memoryService from '../services/taila-memory.service.js';
import contextService from '../services/taila-context.service.js';
import bootstrapService from '../services/taila-bootstrap.service.js';
import embeddingService from '../services/taila-embedding.service.js';
import checkChromaDB from '../../check-chroma.js';

/**
 * TAILA ASI Memory CLI
 * 
 * Command-line interface para gerenciar a memória da TAILA
 */

const commands = {
    list: listMemories,
    search: searchMemories,
    stats: showStats,
    delete: deleteMemory,
    bootstrap: runBootstrap,
    checkpoint: createCheckpoint,
    export: exportMemory,
    help: showHelp
};

async function main() {
    const args = process.argv.slice(2);
    const command = args[0] || 'help';
    const params = args.slice(1);

    if (!commands[command]) {
        console.error(`❌ Comando desconhecido: ${command}`);
        showHelp();
        process.exit(1);
    }

    try {
        // Auto-check ChromaDB antes de qualquer comando
        const chromaRunning = await checkChromaDB();
        if (!chromaRunning) {
            console.error('❌ ChromaDB não está disponível. Execute: chroma run --path ./data/chroma');
            process.exit(1);
        }

        await commands[command](params);
    } catch (error) {
        console.error(`❌ Erro ao executar comando:`, error.message);
        process.exit(1);
    }
}

/**
 * List all memories
 */
async function listMemories(params) {
    console.log('📋 Listando memórias da TAILA...\n');

    await memoryService.initialize();
    const stats = await memoryService.getMemoryStats();

    console.log(`Total de memórias: ${stats.total}\n`);
    console.log(`  Conversas: ${stats.conversations}`);
    console.log(`  Mudanças de código: ${stats.codeChanges}`);
    console.log(`  Decisões técnicas: ${stats.decisions}`);
    console.log(`  Documentos: ${stats.docs}`);
}

/**
 * Search memories
 */
async function searchMemories(params) {
    const query = params.join(' ');

    if (!query) {
        console.error('❌ Uso: search <query>');
        process.exit(1);
    }

    console.log(`🔍 Buscando: "${query}"\n`);

    await memoryService.initialize();
    const context = await contextService.getRelevantContext(query);

    if (!context.hasContext) {
        console.log('❌ Nenhuma memória relevante encontrada.');
        return;
    }

    console.log(`✅ Encontradas ${context.memoriesFound} memórias relevantes:\n`);

    context.memories.forEach((memory, index) => {
        console.log(`${index + 1}. [${memory.metadata.type}] ${memory.id}`);
        console.log(`   Score: ${memory.finalScore.toFixed(3)}`);
        console.log(`   Data: ${new Date(memory.metadata.timestamp).toLocaleDateString('pt-BR')}`);

        if (memory.metadata.type === 'code_change') {
            console.log(`   Arquivo: ${memory.metadata.file}`);
        } else if (memory.metadata.type === 'technical_decision') {
            console.log(`   Decisão: ${memory.metadata.decision}`);
        }

        console.log('');
    });
}

/**
 * Show statistics
 */
async function showStats(params) {
    console.log('📊 Estatísticas da Memória TAILA\n');

    await memoryService.initialize();
    const stats = await memoryService.getMemoryStats();
    const embeddingStats = embeddingService.getEmbeddingStats();

    console.log('=== Memórias Armazenadas ===');
    console.log(`Total: ${stats.total}`);
    console.log(`  Conversas: ${stats.conversations}`);
    console.log(`  Mudanças de código: ${stats.codeChanges}`);
    console.log(`  Decisões técnicas: ${stats.decisions}`);
    console.log(`  Documentos: ${stats.docs}\n`);

    console.log('=== Embeddings ===');
    console.log(`Total gerado: ${embeddingStats.totalEmbeddings}`);
    console.log(`Tokens processados: ${embeddingStats.totalTokens.toLocaleString()}`);
    console.log(`Custo total: $${embeddingStats.totalCost.toFixed(4)}`);
    console.log(`Custo médio/embedding: $${embeddingStats.averageCostPerEmbedding.toFixed(6)}`);
    console.log(`Taxa de sucesso: ${embeddingStats.successRate}`);
}

/**
 * Delete a memory
 */
async function deleteMemory(params) {
    const memoryId = params[0];

    if (!memoryId) {
        console.error('❌ Uso: delete <memory-id>');
        process.exit(1);
    }

    console.log(`🗑️ Deletando memória: ${memoryId}`);

    await memoryService.initialize();
    const success = await memoryService.deleteMemory(memoryId);

    if (success) {
        console.log('✅ Memória deletada com sucesso');
    } else {
        console.log('❌ Falha ao deletar memória');
    }
}

/**
 * Run bootstrap
 */
async function runBootstrap(params) {
    console.log('🚀 Iniciando bootstrap da memória TAILA...\n');

    await memoryService.initialize();

    const docPaths = params.length > 0 ? params : undefined;
    const results = await bootstrapService.bootstrapFromDocs(docPaths);

    console.log('\n📊 Resultados do Bootstrap:');
    console.log(`  Total: ${results.total}`);
    console.log(`  Processados: ${results.processed}`);
    console.log(`  Falhas: ${results.failed}\n`);

    if (results.processed > 0) {
        console.log('✅ Documentos processados:');
        results.documents
            .filter(doc => doc.success)
            .forEach(doc => {
                console.log(`  - ${doc.path} (${doc.sections} seções)`);
            });
    }

    if (results.failed > 0) {
        console.log('\n❌ Falhas:');
        results.documents
            .filter(doc => !doc.success)
            .forEach(doc => {
                console.log(`  - ${doc.path}: ${doc.error}`);
            });
    }

    // Validate
    console.log('\n🔍 Validando bootstrap...');
    const validation = await bootstrapService.validateBootstrap();

    if (validation.success) {
        console.log(`✅ Bootstrap validado: ${validation.documentsCount} documentos na memória`);
    } else {
        console.log(`❌ Validação falhou: ${validation.error}`);
    }
}

/**
 * Create checkpoint
 */
async function createCheckpoint(params) {
    const description = params.join(' ');

    if (!description) {
        console.error('❌ Uso: checkpoint <descrição da sessão>');
        process.exit(1);
    }

    console.log(`💾 Criando checkpoint: "${description}"\n`);

    const timestamp = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const filename = `${timestamp}-${description.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}.md`;
    const filepath = `MORPHEUS HD/SESSIONS/${filename}`;

    const content = `# ${description}

**Data**: ${new Date().toLocaleDateString('pt-BR')}  
**Status**: 🟢 Em Andamento  
**Contexto**: [Descreva brevemente o que estamos fazendo]

## Objetivo
[O que queremos alcançar nesta sessão]

## Decisões Tomadas
- [Decisão 1]
- [Decisão 2]

## Código Criado/Modificado
- [Arquivo 1]: [O que foi feito]
- [Arquivo 2]: [O que foi feito]

## Próximos Passos
- [ ] [Passo 1]
- [ ] [Passo 2]

## Notas Importantes
[Qualquer contexto crítico que não pode ser perdido]

---

**TAILA ASI 1.0**  
*"Checkpoint criado. Contexto preservado."*
`;

    // Write checkpoint file
    const fs = await import('fs/promises');
    await fs.writeFile(filepath, content, 'utf-8');

    console.log(`✅ Checkpoint criado: ${filepath}`);
    console.log('\n💡 Dica: Edite o arquivo para adicionar detalhes da sessão');
    console.log('   Quando acordar, peça ao Jera para continuar esta sessão');
}

/**
 * Export memory
 */
async function exportMemory(params) {
    console.log('📦 Exportação de memória não implementada ainda');
    console.log('   (Feature planejada para fase futura)');
}

/**
 * Show help
 */
function showHelp() {
    console.log(`
🧠 TAILA ASI Memory CLI

Uso: node src/scripts/taila-memory-cli.js <comando> [argumentos]

Comandos disponíveis:

  list                    Lista todas as memórias armazenadas
  search <query>          Busca memórias por query semântica
  stats                   Mostra estatísticas da memória
  delete <memory-id>      Deleta uma memória específica
  bootstrap [paths...]    Inicializa memória com documentos
  checkpoint <descrição>  Cria checkpoint de sessão atual
  export <dir>            Exporta memória (não implementado)
  help                    Mostra esta ajuda

Exemplos:

  node src/scripts/taila-memory-cli.js list
  node src/scripts/taila-memory-cli.js search "frontend integration"
  node src/scripts/taila-memory-cli.js stats
  node src/scripts/taila-memory-cli.js bootstrap
  node src/scripts/taila-memory-cli.js checkpoint "Implementando Auth0"
  node src/scripts/taila-memory-cli.js delete conv_123456
`);
}

// Run CLI
main();
