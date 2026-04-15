
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createFromTemplate } from '../src/services/typebot.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carregar .env do backend
dotenv.config({ path: path.join(__dirname, '../.env') });

async function runTest() {
    console.log('🧪 Iniciando teste de provisionamento Typebot isolado...');

    const patches = {
        nomeIntro: "Teste Isolado Bot",
        situacaoPergunta: "Esta é uma pergunta de teste de situação?",
        whatsappPergunta: "Qual seu zap de teste?",
        name: "Bot de Teste Isolado " + Date.now()
    };

    try {
        console.log('📡 Chamando createFromTemplate...');
        const result = await createFromTemplate({
            // Workspace e Template virão do .env
            workspaceId: process.env.TYPEBOT_WORKSPACE_ID,
            templateId: process.env.TYPEBOT_TEMPLATE_ID,
            patches
        });

        console.log('✅ SUCESSO! Bot criado:');
        console.log(JSON.stringify(result, null, 2));

    } catch (error) {
        console.error('❌ FALHA NO TESTE:');
        console.error(error);
    }
}

runTest();
