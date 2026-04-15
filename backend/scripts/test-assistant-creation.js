import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from backend root explicitly BEFORE importing service
dotenv.config({ path: path.join(__dirname, '../.env') });

// Dynamic import to ensure env is loaded
const { default: nexusSOService } = await import('../src/services/nexusSO.service.js');

async function testAssistantCreation() {
    console.log('🧪 Testando criação de Assistant na Azure...');

    const mockChatbotConfig = {
        chatbot_config: {
            nome: 'Test Bot',
            empresa: 'TaskDun Labs',
            objetivo_primario: 'Validação Técnica'
        },
        system_prompt: 'Você é um assistente de teste. Responda apenas com "Funciona!".'
    };

    const result = await nexusSOService._createAzureAssistant(mockChatbotConfig, 'TEST-CLIENT-001');
    console.log('Result:', JSON.stringify(result, null, 2));

    if (result.status === 'created') {
        console.log('✅ SUCESSO! Assistant criado.');
    } else {
        console.error('❌ FALHA ou PULADO.');
    }
}

testAssistantCreation();
