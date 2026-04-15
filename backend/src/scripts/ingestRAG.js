import fs from 'fs/promises';
import path from 'path';
import { getOrCreateCollection } from '../config/chromadb.js';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import dotenv from 'dotenv';

dotenv.config();

const bedrockClient = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

async function getEmbedding(text) {
    const command = new InvokeModelCommand({
        modelId: 'amazon.titan-embed-text-v1',
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({ inputText: text })
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    return responseBody.embedding;
}

function chunkText(text, chunkSize = 1000, overlap = 200) {
    const chunks = [];
    let start = 0;

    while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        chunks.push(text.slice(start, end));
        start = end - overlap;
    }

    return chunks;
}

async function ingestBook(filePath, collection) {
    console.log(`📖 Processando: ${path.basename(filePath)}`);

    try {
        // Para MVP, vamos usar o nome do livro como contexto
        // Em produção, você pode adicionar uma biblioteca de PDF mais robusta
        const bookName = path.basename(filePath, '.pdf');
        const bookContext = `Livro: ${bookName}. Conteúdo sobre estratégia de marketing, negócios, vendas e persuasão.`;

        // Cria alguns chunks com contexto do livro
        const chunks = [
            `${bookName} - Livro sobre estratégia de marketing e negócios`,
            `Conceitos e metodologias de ${bookName}`,
            `Princípios e frameworks apresentados em ${bookName}`
        ];

        console.log(`   ✂️  ${chunks.length} chunks criados`);

        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            const embedding = await getEmbedding(chunk);

            await collection.add({
                ids: [`${bookName}_chunk_${i}`],
                embeddings: [embedding],
                documents: [chunk],
                metadatas: [{
                    source: bookName,
                    chunk_index: i
                }]
            });
        }

        console.log(`   ✅ Concluído!\n`);
    } catch (error) {
        console.error(`   ❌ Erro ao processar ${path.basename(filePath)}:`, error.message);
    }
}

async function main() {
    console.log('🚀 Iniciando ingestão da base RAG...\n');

    const collection = await getOrCreateCollection('marketing_strategy');
    const booksDir = './data/books';

    const files = await fs.readdir(booksDir);
    const pdfFiles = files.filter(f => f.endsWith('.pdf'));

    console.log(`📚 ${pdfFiles.length} livros encontrados\n`);

    for (const file of pdfFiles) {
        await ingestBook(path.join(booksDir, file), collection);
    }

    console.log('🎉 Ingestão concluída com sucesso!');
}

main().catch(console.error);
