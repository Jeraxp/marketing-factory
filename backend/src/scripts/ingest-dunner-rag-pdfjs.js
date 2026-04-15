#!/usr/bin/env node

/**
 * DUNNER RAG INGESTION SYSTEM (PDFJS)
 * 
 * Processa PDFs da pasta RAG-dunner usando pdfjs-dist
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-28
 */

import fs from 'fs';
import path from 'path';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { ChromaClient } from 'chromadb';
import dotenv from 'dotenv';

dotenv.config();

// Configuração
const RAG_FOLDER = path.join(process.cwd(), 'RAG-dunner');
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;
const COLLECTION_NAME = 'dunner_knowledge_base';

// Clientes
const bedrockClient = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const chromaClient = new ChromaClient({ path: 'http://localhost:8000' });

/**
 * Gera embedding usando Amazon Titan Embed Text v1
 */
async function generateEmbedding(text) {
    const payload = {
        inputText: text.substring(0, 8000)
    };

    const command = new InvokeModelCommand({
        modelId: 'amazon.titan-embed-text-v1',
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(payload)
    });

    try {
        const response = await bedrockClient.send(command);
        const responseBody = JSON.parse(new TextDecoder().decode(response.body));
        return responseBody.embedding;
    } catch (error) {
        console.error('❌ Erro ao gerar embedding:', error.message);
        throw error;
    }
}

/**
 * Divide texto em chunks com overlap
 */
function chunkText(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
    const words = text.split(/\s+/);
    const chunks = [];

    for (let i = 0; i < words.length; i += chunkSize - overlap) {
        const chunk = words.slice(i, i + chunkSize).join(' ');
        if (chunk.trim().length > 50) {
            chunks.push(chunk);
        }
    }

    return chunks;
}

/**
 * Extrai texto de um PDF usando pdfjs-dist
 */
async function extractTextFromPDF(pdfPath) {
    try {
        const data = new Uint8Array(fs.readFileSync(pdfPath));
        const loadingTask = pdfjsLib.getDocument({ data });
        const pdf = await loadingTask.promise;

        let fullText = '';

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n';
        }

        return fullText;
    } catch (error) {
        console.error(`❌ Erro ao ler PDF ${path.basename(pdfPath)}:`, error.message);
        return null;
    }
}

/**
 * Processa todos os PDFs da pasta RAG-dunner
 */
async function ingestRAG() {
    console.log('🐺 DUNNER RAG INGESTION SYSTEM (PDFJS)');
    console.log('======================================\n');

    // 1. Verificar ChromaDB
    try {
        await chromaClient.heartbeat();
        console.log('✅ ChromaDB conectado\n');
    } catch (error) {
        console.error('❌ ChromaDB não está rodando. Execute: chroma run --path ./data/chroma');
        process.exit(1);
    }

    // 2. Criar collection
    let collection;
    try {
        collection = await chromaClient.getOrCreateCollection({
            name: COLLECTION_NAME,
            metadata: { description: 'Base de conhecimento do Dunner Alfa' },
            embeddingFunction: null
        });
        console.log(`✅ Collection "${COLLECTION_NAME}" pronta\n`);
    } catch (error) {
        console.error('❌ Erro ao criar collection:', error.message);
        process.exit(1);
    }

    // 3. Listar PDFs
    const files = fs.readdirSync(RAG_FOLDER).filter(f => f.endsWith('.pdf'));
    console.log(`📚 Encontrados ${files.length} PDFs para processar\n`);

    // 4. Processar cada PDF
    let totalChunks = 0;
    let processedFiles = 0;
    let failedFiles = 0;

    for (const file of files) {
        const filePath = path.join(RAG_FOLDER, file);
        const fileName = path.basename(file, '.pdf');

        console.log(`📖 Processando: ${fileName}...`);

        // Extrair texto
        const text = await extractTextFromPDF(filePath);
        if (!text || text.trim().length < 100) {
            console.log(`   ⚠️  Texto insuficiente. Pulando...\n`);
            failedFiles++;
            continue;
        }

        // Dividir em chunks
        const chunks = chunkText(text);
        console.log(`   📄 ${chunks.length} chunks criados`);

        // Gerar embeddings
        const embeddings = [];
        const documents = [];
        const metadatas = [];
        const ids = [];

        for (let i = 0; i < chunks.length; i++) {
            try {
                const embedding = await generateEmbedding(chunks[i]);
                embeddings.push(embedding);
                documents.push(chunks[i]);
                metadatas.push({
                    source: fileName,
                    chunk_index: i,
                    total_chunks: chunks.length
                });
                ids.push(`${fileName}_chunk_${i}`);

                if ((i + 1) % 10 === 0) {
                    console.log(`   ⚙️  Processados ${i + 1}/${chunks.length} chunks...`);
                }
            } catch (error) {
                console.error(`   ❌ Erro no chunk ${i}:`, error.message);
            }
        }

        // Adicionar ao ChromaDB
        try {
            await collection.add({
                ids,
                embeddings,
                documents,
                metadatas
            });
            console.log(`   ✅ ${embeddings.length} chunks adicionados\n`);
            totalChunks += embeddings.length;
            processedFiles++;
        } catch (error) {
            console.error(`   ❌ Erro ao adicionar ao ChromaDB:`, error.message);
            failedFiles++;
        }
    }

    // 5. Resumo
    console.log('\n======================================');
    console.log('📊 RESUMO DA INGESTÃO');
    console.log('======================================');
    console.log(`✅ Arquivos processados: ${processedFiles}/${files.length}`);
    console.log(`❌ Arquivos com falha: ${failedFiles}`);
    console.log(`📦 Total de chunks: ${totalChunks}`);
    console.log(`💾 Collection: ${COLLECTION_NAME}`);
    console.log('\n🐺 Base de conhecimento do Dunner pronta!');
}

// Executar
ingestRAG().catch(error => {
    console.error('❌ Erro fatal:', error);
    process.exit(1);
});
