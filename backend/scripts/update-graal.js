/**
 * update-graal.js
 * 
 * Script para adicionar novos chunks ao Azure Cognitive Search (GRAAL embedding)
 * após sessões importantes de desenvolvimento.
 * 
 * Uso:
 *   node update-graal.js ../taila-revival/memory-updates/2024-12-29-fluxen-removal.json
 * 
 * Ou para adicionar múltiplos arquivos:
 *   node update-graal.js ../taila-revival/memory-updates/chunk1.json ../taila-revival/memory-updates/chunk2.json
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Azure Cognitive Search config
const SEARCH_ENDPOINT = 'https://marketingpro.search.windows.net';
const SEARCH_API_KEY = process.env.AZURE_SEARCH_API_KEY || '0r4G4jiqBHmnrn5wVCqYZvZ36xmKVFyHlNKDO3DXUNAzSeAxNCvG';
const INDEX_NAME = 'taksindex';

/**
 * Valida se o chunk tem todos os campos obrigatórios
 */
function validateChunk(chunk) {
  const required = ['titulo', 'capitulo', 'tema', 'conteudo'];
  const missing = required.filter(field => !chunk[field]);
  
  if (missing.length > 0) {
    throw new Error(`Chunk inválido. Campos faltando: ${missing.join(', ')}`);
  }

  if (chunk.titulo.length > 200) {
    console.warn(`⚠️  Título muito longo (${chunk.titulo.length} chars). Considere encurtar.`);
  }

  return true;
}

/**
 * Gera ID único para o chunk
 */
function generateChunkId(titulo, timestamp) {
  const sanitized = titulo
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .substring(0, 50);
  return `chunk-${timestamp}-${sanitized}`;
}

/**
 * Faz upload de um único chunk para o Azure Search
 */
async function uploadChunk(chunkData) {
  const timestamp = Date.now();
  
  validateChunk(chunkData);

  const document = {
    id: generateChunkId(chunkData.titulo, timestamp),
    titulo: chunkData.titulo,
    capitulo: chunkData.capitulo,
    tema: chunkData.tema,
    conteudo: chunkData.conteudo
  };

  const url = `${SEARCH_ENDPOINT}/indexes/${INDEX_NAME}/docs/index?api-version=2023-11-01`;

  try {
    const response = await axios.post(
      url,
      {
        value: [
          {
            '@search.action': 'mergeOrUpload',
            ...document
          }
        ]
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'api-key': SEARCH_API_KEY
        }
      }
    );

    if (response.data.value && response.data.value[0].status) {
      console.log(`✅ Chunk adicionado: "${document.titulo}" (ID: ${document.id})`);
      return { success: true, id: document.id };
    } else {
      throw new Error('Resposta inesperada do Azure');
    }
  } catch (error) {
    console.error(`❌ Erro ao adicionar chunk: ${error.message}`);
    if (error.response) {
      console.error('Detalhes:', error.response.data);
    }
    return { success: false, error: error.message };
  }
}

/**
 * Processa arquivo(s) JSON e adiciona ao embedding
 */
async function updateGraal(filePaths) {
  console.log('🧠 TAILA GRAAL - Update Embedding');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const results = {
    success: [],
    failed: []
  };

  for (const filePath of filePaths) {
    console.log(`📄 Processando: ${path.basename(filePath)}`);

    try {
      if (!fs.existsSync(filePath)) {
        console.error(`❌ Arquivo não encontrado: ${filePath}\n`);
        results.failed.push({ file: filePath, reason: 'Arquivo não encontrado' });
        continue;
      }

      const rawData = fs.readFileSync(filePath, 'utf-8');
      const chunkData = JSON.parse(rawData);

      const result = await uploadChunk(chunkData);

      if (result.success) {
        results.success.push({ file: filePath, id: result.id });
      } else {
        results.failed.push({ file: filePath, reason: result.error });
      }

      // Delay para evitar rate limiting
      await new Promise(resolve => setTimeout(resolve, 500));

    } catch (error) {
      console.error(`❌ Erro ao processar ${filePath}: ${error.message}\n`);
      results.failed.push({ file: filePath, reason: error.message });
    }
  }

  // Relatório final
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 RELATÓRIO FINAL');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  console.log(`✅ Sucesso: ${results.success.length}`);
  console.log(`❌ Falhas: ${results.failed.length}`);

  if (results.success.length > 0) {
    console.log('\n✅ Chunks adicionados:');
    results.success.forEach(r => {
      console.log(`   - ${path.basename(r.file)} → ${r.id}`);
    });
  }

  if (results.failed.length > 0) {
    console.log('\n❌ Falhas:');
    results.failed.forEach(r => {
      console.log(`   - ${path.basename(r.file)}: ${r.reason}`);
    });
  }

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎯 Para testar o embedding atualizado:');
  console.log('   node query-memory.js "sua query aqui" 3');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

// Main
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('❌ Uso: node update-graal.js <arquivo1.json> [arquivo2.json] ...');
  console.log('\nExemplo:');
  console.log('  node update-graal.js ../taila-revival/memory-updates/2024-12-29-fluxen-removal.json');
  process.exit(1);
}

updateGraal(args).catch(error => {
  console.error('💥 Erro fatal:', error);
  process.exit(1);
});
