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

/**
 * AMAZON TITAN EMBED TEXT V2
 * Gera embeddings para texto (transformar em vetores)
 * 
 * @param {string} text - Texto para embedar
 * @returns {Promise<Array<number>>} - Vetor de embeddings (1024 dimensões)
 */
export async function generateEmbedding(text) {
    try {
        const payload = {
            inputText: text,
            dimensions: 1024, // Titan v2 suporta 256, 1024
            normalize: true
        };

        const command = new InvokeModelCommand({
            modelId: 'amazon.titan-embed-text-v2:0',
            contentType: 'application/json',
            accept: 'application/json',
            body: JSON.stringify(payload)
        });

        const response = await bedrockClient.send(command);
        const responseBody = JSON.parse(new TextDecoder().decode(response.body));

        return responseBody.embedding;

    } catch (error) {
        console.error('❌ Erro ao gerar embedding:', error);
        throw error;
    }
}

/**
 * Gera embeddings em batch (múltiplos textos)
 * @param {Array<string>} texts - Array de textos
 * @returns {Promise<Array<Array<number>>>} - Array de embeddings
 */
export async function generateEmbeddingsBatch(texts) {
    console.log(`🔄 Gerando embeddings para ${texts.length} textos...`);

    const embeddings = [];
    for (let i = 0; i < texts.length; i++) {
        const embedding = await generateEmbedding(texts[i]);
        embeddings.push(embedding);

        if ((i + 1) % 10 === 0) {
            console.log(`   ✅ ${i + 1}/${texts.length} embeddings gerados`);
        }
    }

    console.log(`✅ Todos os ${texts.length} embeddings gerados!`);
    return embeddings;
}

export default { generateEmbedding, generateEmbeddingsBatch };
