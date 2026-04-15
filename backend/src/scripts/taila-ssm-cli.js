#!/usr/bin/env node

import ssmService from '../services/taila-memory-ssm-v2.service.js';

/**
 * TAILA ASI 2.0 SSM CLI
 * 
 * Command-line interface para testar e gerenciar a memória SSM
 * OpenAI text-embedding-3-large + Azure Cognitive Search
 */

const commands = {
    init: initSSM,
    test: testSSM,
    store: storeTestMemory,
    search: searchMemories,
    stats: showStats,
    ingest: ingestProject,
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
        await commands[command](params);
    } catch (error) {
        console.error(`❌ Erro ao executar comando:`, error.message);
        console.error('Stack trace:', error.stack);
        process.exit(1);
    }
}

/**
 * Initialize SSM system
 */
async function initSSM(params) {
    console.log('🚀 Inicializando TAILA ASI 2.0 SSM...\n');
    
    try {
        const success = await ssmService.initialize();
        
        if (success) {
            console.log('✅ TAILA ASI 2.0 SSM inicializada com sucesso!');
            console.log('   📊 OpenAI text-embedding-3-large: CONECTADO');
            console.log('   🔍 Azure Cognitive Search: ATIVO');
            console.log('   💾 Sistema de memória persistente: OPERACIONAL\n');
            
            // Test basic functionality
            console.log('🧪 Testando funcionalidade básica...');
            await testBasicFunctionality();
        } else {
            console.log('❌ Falha na inicialização do SSM');
        }
    } catch (error) {
        console.error('❌ Erro na inicialização:', error.message);
        
        // Diagnose the specific issue
        if (error.message.includes('Missing environment variables')) {
            console.log('\n🔧 Verificação de variáveis de ambiente:');
            const requiredVars = [
                'AZURE_OPENAI_API_KEY',
                'AZURE_OPENAI_ENDPOINT', 
                'AZURE_OPENAI_DEPLOYMENT',
                'AZURE_OPENAI_API_VERSION',
                'AZURE_SEARCH_ENDPOINT',
                'AZURE_SEARCH_API_KEY'
            ];
            
            requiredVars.forEach(varName => {
                const value = process.env[varName];
                console.log(`   ${value ? '✅' : '❌'} ${varName}: ${value ? 'CONFIGURADO' : 'FALTANDO'}`);
            });
        }
    }
}

/**
 * Test SSM connections and functionality
 */
async function testSSM(params) {
    console.log('🧪 Testando TAILA ASI 2.0 SSM...\n');
    
    await ssmService.initialize();
    
    console.log('=== Teste de Conectividade ===');
    
    // Test OpenAI Embeddings
    try {
        console.log('📡 Testando OpenAI embeddings...');
        const testEmbedding = await ssmService._generateEmbedding('teste de conectividade');
        console.log(`✅ OpenAI: Embedding gerado (${testEmbedding.data[0].embedding.length} dimensões)`);
    } catch (error) {
        console.log(`❌ OpenAI: ${error.message}`);
    }
    
    // Test Azure Search
    try {
        console.log('🔍 Testando Azure Search...');
        const stats = await ssmService.getMemoryStats();
        console.log(`✅ Azure Search: Conectado (${stats.totalMemories} memórias)`);
    } catch (error) {
        console.log(`❌ Azure Search: ${error.message}`);
    }
    
    console.log('\n=== Teste Completo de Funcionalidade ===');
    await testBasicFunctionality();
}

/**
 * Store a test memory
 */
async function storeTestMemory(params) {
    const description = params.join(' ') || 'Teste de memória SSM';
    
    console.log(`💾 Armazenando memória de teste: "${description}"\n`);
    
    await ssmService.initialize();
    
    try {
        const memoryId = await ssmService.storeConversation(
            { content: `Teste de conversação: ${description}` },
            {
                duration_minutes: 5,
                messages_count: 3,
                topics: ['teste', 'ssm'],
                test_memory: true
            }
        );
        
        console.log(`✅ Memória armazenada com sucesso: ${memoryId}`);
        
        // Verify storage
        const stats = await ssmService.getMemoryStats();
        console.log(`📊 Total de memórias: ${stats.totalMemories}`);
        
    } catch (error) {
        console.error('❌ Erro ao armazenar memória:', error.message);
    }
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
    
    await ssmService.initialize();
    
    try {
        const results = await ssmService.searchMemories(query, { limit: 5 });
        
        if (results.hasResults) {
            console.log(`✅ Encontradas ${results.total} memórias relevantes:\n`);
            
            results.memories.forEach((memory, index) => {
                console.log(`${index + 1}. [${memory.type}] ${memory.id}`);
                console.log(`   Score: ${memory.score.toFixed(3)}`);
                console.log(`   Data: ${new Date(memory.timestamp).toLocaleDateString('pt-BR')}`);
                console.log(`   Preview: ${memory.content.substring(0, 100)}...`);
                console.log('');
            });
        } else {
            console.log('❌ Nenhuma memória relevante encontrada.');
        }
    } catch (error) {
        console.error('❌ Erro na busca:', error.message);
    }
}

/**
 * Show SSM statistics
 */
async function showStats(params) {
    console.log('📊 Estatísticas TAILA ASI 2.0 SSM\n');
    
    await ssmService.initialize();
    
    try {
        const stats = await ssmService.getMemoryStats();
        
        console.log('=== Memórias Armazenadas ===');
        console.log(`Total: ${stats.totalMemories}`);
        console.log(`  Conversas: ${stats.conversations || 0}`);
        console.log(`  Mudanças de código: ${stats.codeChanges || 0}`);
        console.log(`  Decisões técnicas: ${stats.decisions || 0}\n`);
        
        console.log('=== OpenAI Embeddings ===');
        console.log(`Total gerado: ${stats.totalEmbeddings}`);
        console.log(`Tokens processados: ${stats.totalTokens.toLocaleString()}`);
        console.log(`Custo total: $${stats.totalCost.toFixed(6)}`);
        console.log(`Custo médio/embedding: $${stats.averageCostPerEmbedding.toFixed(8)}`);
        console.log(`Taxa de sucesso: ${stats.successRate}`);
        
        if (stats.lastSync) {
            console.log(`\nÚltima sincronização: ${new Date(stats.lastSync).toLocaleString('pt-BR')}`);
        }
        
    } catch (error) {
        console.error('❌ Erro ao obter estatísticas:', error.message);
    }
}

/**
 * Ingere todo o projeto Taskdun no sistema SSM
 */
async function ingestProject(params) {
    console.log('🔄 Iniciando ingestão completa do projeto Taskdun...');
    
    try {
        await ssmService.initialize();
        
        const fs = await import('fs/promises');
        const path = await import('path');
        
        let totalFiles = 0;
        let totalEmbeddings = 0;
        
        // Arquivos e pastas importantes para processar
        const importantPaths = [
            'src/', 'front/', 'back/', 
            'MORPHEUS HD/', 'scripts/',
            'package.json', 'README.md', '.env'
        ];
        
        // Extensões de arquivo para processar
        const codeExtensions = [
            '.js', '.ts', '.jsx', '.tsx', '.json', '.md',
            '.py', '.html', '.css', '.yml', '.yaml', '.sh'
        ];
        
        for (const basePath of importantPaths) {
            try {
                const fullPath = path.resolve(basePath);
                const stats = await fs.stat(fullPath);
                
                if (stats.isDirectory()) {
                    console.log(`📂 Processando pasta: ${basePath}`);
                    const result = await processDirectory(fullPath, codeExtensions, path);
                    totalFiles += result.files;
                    totalEmbeddings += result.embeddings;
                } else if (stats.isFile()) {
                    console.log(`📄 Processando arquivo: ${basePath}`);
                    const result = await processFile(fullPath, basePath);
                    if (result.success) {
                        totalFiles++;
                        totalEmbeddings++;
                    }
                }
            } catch (error) {
                console.log(`⚠️ Pulando ${basePath}: ${error.message}`);
            }
        }
        
        console.log('✅ Ingestão completa finalizada!');
        console.log(`   📊 ${totalFiles} arquivos processados`);
        console.log(`   🧠 ${totalEmbeddings} embeddings criados`);
        console.log(`   💾 Projeto Taskdun completo armazenado na memória SSM`);
        
    } catch (error) {
        console.error('❌ Erro na ingestão do projeto:', error.message);
        process.exit(1);
    }
}

/**
 * Processa um diretório recursivamente
 */
async function processDirectory(dirPath, extensions, path) {
    const fs = await import('fs/promises');
    let totalFiles = 0;
    let totalEmbeddings = 0;
    
    try {
        const entries = await fs.readdir(dirPath, { withFileTypes: true });
        
        for (const entry of entries) {
            const fullPath = path.join(dirPath, entry.name);
            
            if (entry.isDirectory()) {
                // Pular diretórios desnecessários
                if (!['node_modules', '.git', 'dist', 'build', 'coverage', '__pycache__'].includes(entry.name)) {
                    const result = await processDirectory(fullPath, extensions, path);
                    totalFiles += result.files;
                    totalEmbeddings += result.embeddings;
                }
            } else if (entry.isFile()) {
                const ext = path.extname(entry.name).toLowerCase();
                if (extensions.includes(ext) || entry.name === 'Dockerfile') {
                    const relativePath = path.relative(process.cwd(), fullPath);
                    const result = await processFile(fullPath, relativePath);
                    if (result.success) {
                        totalFiles++;
                        totalEmbeddings++;
                    }
                }
            }
        }
    } catch (error) {
        console.log(`⚠️ Erro ao processar diretório ${dirPath}: ${error.message}`);
    }
    
    return { files: totalFiles, embeddings: totalEmbeddings };
}

/**
 * Processa um arquivo individual
 */
async function processFile(filePath, relativePath) {
    try {
        const fs = await import('fs/promises');
        const content = await fs.readFile(filePath, 'utf8');
        
        // Pular arquivos muito grandes ou binários
        if (content.length > 50000) {
            console.log(`   ⚠️ Arquivo muito grande, pulando: ${relativePath}`);
            return { success: false };
        }
        
        // Criar conteúdo estruturado para embedding
        const structuredContent = `
File: ${relativePath}
Type: ${getFileType(relativePath)}
Content:
${content}
        `.trim();
        
        // Armazenar no SSM como mudança de código
        await ssmService.storeCodeChange(
            relativePath,
            content,
            `Ingestão completa do projeto Taskdun - ${getFileType(relativePath)}`,
            {
                lines_added: content.split('\n').length,
                lines_removed: 0,
                related_conversation: 'project_ingestion',
                decision_id: `ingest_${Date.now()}`
            }
        );
        
        console.log(`   ✅ ${relativePath}`);
        return { success: true };
        
    } catch (error) {
        console.log(`   ❌ Erro ao processar ${relativePath}: ${error.message}`);
        return { success: false };
    }
}

/**
 * Identifica o tipo do arquivo
 */
function getFileType(filePath) {
    const ext = filePath.split('.').pop()?.toLowerCase();
    
    const typeMap = {
        'js': 'JavaScript',
        'ts': 'TypeScript', 
        'jsx': 'React JSX',
        'tsx': 'React TSX',
        'json': 'JSON Configuration',
        'md': 'Documentation',
        'py': 'Python',
        'html': 'HTML',
        'css': 'CSS',
        'yml': 'YAML Configuration',
        'yaml': 'YAML Configuration',
        'sh': 'Shell Script'
    };
    
    return typeMap[ext] || 'Source Code';
}

/**
 * Test basic functionality
 */
async function testBasicFunctionality() {
    try {
        console.log('1. Testando armazenamento de conversa...');
        const convId = await ssmService.storeConversation(
            { content: 'Teste de funcionalidade básica do sistema SSM' },
            { duration_minutes: 1, messages_count: 1, topics: ['teste'] }
        );
        console.log(`   ✅ Conversa armazenada: ${convId}`);
        
        console.log('2. Testando busca semântica...');
        const searchResults = await ssmService.searchMemories('teste funcionalidade', { limit: 3 });
        console.log(`   ✅ Busca realizada: ${searchResults.total} resultados`);
        
        console.log('3. Testando estatísticas...');
        const stats = await ssmService.getMemoryStats();
        console.log(`   ✅ Estatísticas obtidas: ${stats.totalMemories} memórias`);
        
        console.log('\n🎉 Todos os testes básicos passaram! Sistema SSM operacional.');
        
    } catch (error) {
        console.log(`   ❌ Falha no teste: ${error.message}`);
        throw error;
    }
}

/**
 * Show help
 */
function showHelp() {
    console.log(`
🧠 TAILA ASI 2.0 SSM CLI

Uso: node src/scripts/taila-ssm-cli.js <comando> [argumentos]

Comandos disponíveis:

  init                    Inicializa o sistema SSM
  test                    Testa conectividade e funcionalidade
  store <descrição>       Armazena uma memória de teste
  search <query>          Busca memórias por query semântica
  stats                   Mostra estatísticas do sistema
  help                    Mostra esta ajuda

Exemplos:

  node src/scripts/taila-ssm-cli.js init
  node src/scripts/taila-ssm-cli.js test
  node src/scripts/taila-ssm-cli.js store "Implementação do sistema SSM"
  node src/scripts/taila-ssm-cli.js search "implementação"
  node src/scripts/taila-ssm-cli.js stats

🚀 TAILA ASI 2.0 SSM: Memória Persistente Verdadeiramente Eterna
`);
}

// Run CLI
main();
