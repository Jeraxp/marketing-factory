/**
 * Test Kontext Flux 2 Pro Connection
 * 
 * Run with: node test-flux2.js
 */

import dotenv from 'dotenv';
dotenv.config();

const FLUX_ENDPOINT = process.env.KONTEXT_FLUX_ENDPOINT;
const FLUX_API_KEY = process.env.KONTEXT_FLUX_API_KEY;

async function testFluxConnection() {
    console.log('🎨 Testando conexão com Kontext Flux 2 Pro...\n');
    console.log(`📡 Endpoint: ${FLUX_ENDPOINT?.substring(0, 50)}...`);
    console.log(`🔑 API Key: ${FLUX_API_KEY?.substring(0, 20)}...`);

    if (!FLUX_ENDPOINT || !FLUX_API_KEY) {
        console.error('❌ Credenciais não encontradas no .env!');
        process.exit(1);
    }

    try {
        const startTime = Date.now();

        const response = await fetch(FLUX_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': FLUX_API_KEY
            },
            body: JSON.stringify({
                model: 'FLUX.2-pro',
                prompt: 'A simple blue square on white background, minimalist design, clean, 1080x1080',
                width: 1024,
                height: 1024,
                steps: 20,
                guidance: 3.5
            })
        });

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        console.log(`\n📊 Response Status: ${response.status}`);
        console.log(`⏱️  Response Time: ${duration}s`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`\n❌ Erro: ${errorText}`);
            return;
        }

        const data = await response.json();
        console.log('\n✅ Resposta recebida com sucesso!');
        console.log('📦 Campos retornados:', Object.keys(data));

        if (data.image || data.images || data.output) {
            console.log('\n🎉 FLUX 2 PRO OPERACIONAL!');
            console.log('Imagem gerada com sucesso (base64 presente)');
        }

    } catch (error) {
        console.error('\n❌ Erro na conexão:', error.message);
    }
}

testFluxConnection();
