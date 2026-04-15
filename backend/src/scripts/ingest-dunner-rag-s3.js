#!/usr/bin/env node

/**
 * DUNNER RAG INGESTION FROM S3
 * 
 * Baixa PDFs do S3, extrai texto com Textract e cria base RAG
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-28
 */

import fs from 'fs';
import path from 'path';
import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import { TextractClient, DetectDocumentTextCommand } from '@aws-sdk/client-textract';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { ChromaClient } from 'chromadb';
import dotenv from 'dotenv';

dotenv.config();

// Configuração
const BUCKET_NAME = 'dunner--use1-az6--xa-s3';
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;
const COLLECTION_NAME = 'dunner_knowledge_base';
const TEMP_DIR = path.join(process.cwd(), 'temp-pdfs');

// Clientes AWS
const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const textractClient = new TextractClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const bedrockClient = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const chromaClient = new ChromaClient({ path: 'http://localhost:8000' });

/**
 * Cria diretório temporário
 */
function ensureTempDir() {
    if (!fs.existsSync(TEMP_DIR)) {
        fs.mkdirSync(TEMP_DIR, { recursive: true });
    }
}

/**
 * Lista PDFs no bucket S3
 */
async function listPDFsFromS3() {
    const command = new ListObjectsV2Command({
        Bucket: BUCKET_NAME
    });

    const response = await s3Client.send(command);
    return response.Contents?.filter(obj => obj.Key.endsWith('.pdf')) || [];
}

/**
 * Baixa PDF do S3
 */
async function downloadPDFFromS3(key) {
    const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key
    });

    const response = await s3Client.send(command);
    const fileName = path.basename(key);
    const filePath = path.join(TEMP_DIR, fileName);

    // Converter stream para buffer e salvar
    const chunks = [];
    for await (const chunk of response.Body) {
        chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    fs.writeFileSync(filePath, buffer);

    return filePath;
}

/**
 * Extrai texto do PDF usando Textract
 */
async function extractTextWithTextract(filePath) {
    try {
        const pdfBuffer = fs.readFileSync(filePath);

        const command = new DetectDocumentTextCommand({
            Document: {
                Bytes: pdfBuffer
            }
        });

        const response = await textractClient.send(command);

        // Extrair texto dos blocos
        const text = response.Blocks
            ?.filter(block => block.BlockType === 'LINE')
            .map(block => block.Text)
            .join('\n') || '';

        return text;
    } catch (error) {
        console.error(`   ❌ Erro no Textract:`, error.message);
        return null;
    }
}

/**
 * Gera embedding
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

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    return responseBody.embedding;
}

/**
 * Divide texto em chunks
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
 * Processa PDFs do S3
 */
async function ingestRAG() {
    console.log('🐺 DUNNER RAG INGESTION FROM S3');
    console.log('================================\n');

    // 1. Preparar ambiente
    ensureTempDir();
    console.log('✅ Diretório temporário criado\n');

    // 2. Verificar ChromaDB
    try {
        await chromaClient.heartbeat();
        console.log('✅ ChromaDB conectado\n');
    } catch (error) {
        console.error('❌ ChromaDB não está rodando');
        process.exit(1);
    }

    // 3. Criar collection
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

    // 4. Listar PDFs no S3
    console.log(`📦 Listando PDFs no bucket ${BUCKET_NAME}...`);
    const pdfObjects = await listPDFsFromS3();
    console.log(`📚 Encontrados ${pdfObjects.length} PDFs\n`);

    // 5. Processar cada PDF
    let totalChunks = 0;
    let processedFiles = 0;
    let failedFiles = 0;

    for (const obj of pdfObjects) {
        const fileName = path.basename(obj.Key, '.pdf');
        console.log(`📖 Processando: ${fileName}...`);

        try {
            // Baixar PDF
            console.log(`   ⬇️  Baixando do S3...`);
            const filePath = await downloadPDFFromS3(obj.Key);

            // Extrair texto com Textract
            console.log(`   📄 Extraindo texto com Textract...`);
            const text = await extractTextWithTextract(filePath);

            if (!text || text.trim().length < 100) {
                console.log(`   ⚠️  Texto insuficiente. Pulando...\n`);
                failedFiles++;
                continue;
            }

            // Dividir em chunks
            const chunks = chunkText(text);
            console.log(`   📦 ${chunks.length} chunks criados`);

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
                        total_chunks: chunks.length,
                        s3_key: obj.Key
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
            await collection.add({
                ids,
                embeddings,
                documents,
                metadatas
            });

            console.log(`   ✅ ${embeddings.length} chunks adicionados\n`);
            totalChunks += embeddings.length;
            processedFiles++;

            // Limpar arquivo temporário
            fs.unlinkSync(filePath);

        } catch (error) {
            console.error(`   ❌ Erro ao processar:`, error.message);
            failedFiles++;
        }
    }

    // 6. Resumo
    console.log('\n================================');
    console.log('📊 RESUMO DA INGESTÃO');
    console.log('================================');
    console.log(`✅ Arquivos processados: ${processedFiles}/${pdfObjects.length}`);
    console.log(`❌ Arquivos com falha: ${failedFiles}`);
    console.log(`📦 Total de chunks: ${totalChunks}`);
    console.log(`💾 Collection: ${COLLECTION_NAME}`);
    console.log(`☁️  Bucket S3: ${BUCKET_NAME}`);
    console.log('\n🐺 Base de conhecimento do Dunner pronta!');

    // Limpar diretório temporário
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
}

// Executar
ingestRAG().catch(error => {
    console.error('❌ Erro fatal:', error);
    process.exit(1);
});
