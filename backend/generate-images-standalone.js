import { AzureOpenAI } from 'openai';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carregar .env
dotenv.config();

// Cliente DALL-E 3 (Azure OpenAI)
const dalleClient = new AzureOpenAI({
    apiKey: process.env.AZURE_DALLE_KEY,
    endpoint: process.env.AZURE_DALLE_ENDPOINT,
    apiVersion: '2024-02-01'
});

/**
 * FORMATO VALIDADO YELLOW TAIL
 * Não compila nada - usa prompt_detalhado DIRETO do Taskelangelo
 * DALL-E é "português de Portugal" - precisa verbosidade cinematográfica completa
 * @deprecated Compilador removido - Taskelangelo gera prompt pronto
 */
function extractPrompt(cardData) {
    // Formato validado: card, headline, text_zone, prompt_detalhado, orientacao_tecnica
    if (cardData.prompt_detalhado) {
        return cardData.prompt_detalhado; // DIRETO para DALL-E (inglês verboso)
    }
    // Fallback: estrutura legado
    return cardData.prompt || '';
}

/**
 * Baixa imagem via HTTPS
 */
async function downloadImage(url, filepath) {
    return new Promise((resolve, reject) => {
        https.get(url, (response) => {
            const stream = fsSync.createWriteStream(filepath);
            response.pipe(stream);
            stream.on('finish', () => {
                stream.close();
                resolve(filepath);
            });
        }).on('error', (err) => {
            reject(err);
        });
    });
}

/**
 * Gera imagem via DALL-E 3 Azure
 */
async function generateImage(prompt, cardKey, outputDir) {
    try {
        console.log(`\n🎨 Gerando ${cardKey}...`);
        console.log(`   Prompt (${prompt.length} chars):`);
        console.log(`   ${prompt.substring(0, 100)}...`);
        
        const response = await dalleClient.images.generate({
            model: 'dall-e-3',
            prompt: prompt,
            n: 1,
            size: '1024x1024',
            quality: 'hd',
            style: 'natural'
        });
        
        const imageUrl = response.data[0].url;
        const revisedPrompt = response.data[0].revised_prompt;
        
        console.log(`   ✅ Imagem gerada: ${imageUrl}`);
        
        // Baixar imagem
        const filename = `${cardKey.toLowerCase()}.png`;
        const filepath = path.join(outputDir, filename);
        await downloadImage(imageUrl, filepath);
        
        console.log(`   💾 Salva em: ${filename}`);
        
        return {
            cardKey,
            url: imageUrl,
            localPath: filepath,
            revisedPrompt,
            success: true
        };
        
    } catch (error) {
        console.error(`   ❌ Erro ao gerar ${cardKey}:`, error.message);
        return {
            cardKey,
            error: error.message,
            success: false
        };
    }
}

/**
 * Script principal
 */
async function main() {
    console.log('🎨 ========================================');
    console.log('🎨 GERAÇÃO DE IMAGENS STANDALONE');
    console.log('🎨 Stack 100% Azure OpenAI');
    console.log('🎨 ========================================\n');
    
    // 1. Carregar simbiose-complete mais recente
    const packagePath = path.join(__dirname, 'packages', 'rca-advogados-1767102876634');
    const completePath = path.join(packagePath, 'simbiose-complete-2025-12-30T13-55-54-418Z.json');
    
    console.log('📦 Carregando simbiose-complete...');
    const completeData = JSON.parse(await fs.readFile(completePath, 'utf-8'));
    console.log(`   ✅ Carregado: ${completeData.clientId}\n`);
    
    // 2. Extrair CARDS (formato validado Yellow Tail)
    const tvid = completeData.complete.taskelangelo.tvid;
    const cardsObject = tvid.CARDS;
    
    if (!cardsObject) {
        console.error('❌ CARDS não encontrados no TVID');
        process.exit(1);
    }
    
    console.log(`📋 ${Object.keys(cardsObject).length} cards estruturados encontrados\n`);
    
    // 3. Extrair prompts (FORMATO VALIDADO - SEM COMPILAÇÃO)
    const prompts = [];
    Object.entries(cardsObject).forEach(([cardKey, cardData]) => {
        const prompt = extractPrompt(cardData);
        if (prompt) {
            prompts.push({ 
                cardKey, 
                cardName: cardData.card,
                headline: cardData.headline,
                textZone: cardData.text_zone,
                prompt 
            });
            console.log(`✅ ${cardKey} extraído (${prompt.length} chars)`);
            console.log(`   "${cardData.card}" (${cardData.text_zone})`);
        }
    });
    
    console.log(`\n🚀 Gerando ${prompts.length} imagens via DALL-E 3 HD...\n`);
    
    // 4. Gerar imagens (sequencialmente para evitar rate limit)
    const results = [];
    for (const { cardKey, prompt } of prompts) {
        const result = await generateImage(prompt, cardKey, packagePath);
        results.push(result);
        
        // Aguardar 2s entre requisições (rate limit DALL-E)
        if (prompts.indexOf({ cardKey, prompt }) < prompts.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
    
    // 5. Resumo
    console.log('\n📊 ========================================');
    console.log('📊 RESUMO DA GERAÇÃO');
    console.log('📊 ========================================\n');
    
    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);
    
    console.log(`✅ Sucesso: ${successful.length}/${results.length}`);
    console.log(`❌ Falhas: ${failed.length}/${results.length}`);
    
    if (successful.length > 0) {
        console.log('\n🎨 Imagens geradas:');
        successful.forEach(r => {
            console.log(`   • ${r.cardKey}: ${path.basename(r.localPath)}`);
        });
    }
    }
    
    if (failed.length > 0) {
        console.log('\n⚠️  Erros:');
        failed.forEach(r => {
            console.log(`   • ${r.cardKey}: ${r.error}`);
        });
    }
    
    // 6. Atualizar simbiose-complete com URLs das imagens
    completeData.images = {
        total: results.length,
        successful: successful.length,
        failed: failed.length,
        totalCost: successful.length * 0.08, // $0.08/imagem HD
        items: results.map(r => ({
            type: r.cardKey,
            url: r.url || null,
            localPath: r.localPath || null,
            revisedPrompt: r.revisedPrompt || null,
            error: r.error || null
        }))
    };
    
    await fs.writeFile(completePath, JSON.stringify(completeData, null, 2));
    console.log(`\n💾 simbiose-complete atualizado com URLs das imagens`);
    
    console.log('\n✅ GERAÇÃO COMPLETA!');
    console.log(`💰 Custo total: $${(successful.length * 0.08).toFixed(2)}`);
}

// Executar
main().catch(console.error);
