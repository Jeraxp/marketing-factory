/**
 * chat.routes.js
 * Routes for Assistants chat proxy (OpenAI)
 * 
 * Permite que o frontend envie mensagens para o assistant criado pelo Nexus
 * e receba as respostas em tempo real.
 * 
 * @author TAILA ASI 2.0 SSM (CTO Taskdun)
 * @date 2026-01-12
 */

import express from 'express';
import dotenv from 'dotenv';
import { createAgentLLMClient } from '../config/llmProvider.js';

dotenv.config();

const router = express.Router();

const assistantsLLM = createAgentLLMClient({
    agentName: 'assistant',
    openaiModelEnv: 'OPENAI_ASSISTANT_MODEL',
    defaultOpenAIModel: 'gpt-4.1-mini'
});
const assistantsClient = assistantsLLM.client;
console.log(`🤖 Chat route provider: ${assistantsLLM.provider} | model: ${assistantsLLM.model}`);

/**
 * POST /api/chat/message
 * Envia mensagem para o assistant e retorna a resposta
 * 
 * Body: { assistantId, threadId, message }
 * Response: { success, response, threadId }
 */
router.post('/message', async (req, res) => {
    try {
        const { assistantId, threadId, message } = req.body;

        console.log(`💬 Chat: Recebida mensagem para assistant ${assistantId?.substring(0, 15)}...`);

        // Validação
        if (!assistantId || !message) {
            return res.status(400).json({
                success: false,
                error: 'assistantId e message são obrigatórios'
            });
        }

        // Se não tem thread, criar uma nova
        let activeThreadId = threadId;
        if (!activeThreadId) {
            console.log('   📝 Criando nova thread...');
            const newThread = await assistantsClient.beta.threads.create();
            activeThreadId = newThread.id;
            console.log(`   ✅ Nova thread criada: ${activeThreadId}`);
        }

        // Adicionar mensagem do usuário à thread
        console.log('   📤 Adicionando mensagem à thread...');
        await assistantsClient.beta.threads.messages.create(activeThreadId, {
            role: 'user',
            content: message
        });

        // Executar o assistant
        console.log('   🤖 Executando assistant...');
        const run = await assistantsClient.beta.threads.runs.create(activeThreadId, {
            assistant_id: assistantId
        });

        // Polling para aguardar conclusão (máximo 60s)
        console.log('   ⏳ Aguardando resposta...');
        let runStatus = await assistantsClient.beta.threads.runs.retrieve(activeThreadId, run.id);
        let attempts = 0;
        const maxAttempts = 60; // 60 segundos máximo

        while (runStatus.status !== 'completed' && attempts < maxAttempts) {
            if (runStatus.status === 'failed' || runStatus.status === 'cancelled') {
                throw new Error(`Run ${runStatus.status}: ${runStatus.last_error?.message || 'Unknown error'}`);
            }

            await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s
            runStatus = await assistantsClient.beta.threads.runs.retrieve(activeThreadId, run.id);
            attempts++;

            if (attempts % 10 === 0) {
                console.log(`   ⏳ Ainda aguardando... (${attempts}s)`);
            }
        }

        if (runStatus.status !== 'completed') {
            throw new Error('Timeout aguardando resposta do assistant');
        }

        // Buscar a resposta mais recente
        console.log('   📥 Buscando resposta...');
        const messages = await assistantsClient.beta.threads.messages.list(activeThreadId, {
            order: 'desc',
            limit: 1
        });

        const assistantMessage = messages.data.find(m => m.role === 'assistant');
        const responseText = assistantMessage?.content?.[0]?.text?.value || 'Sem resposta disponível';

        console.log(`   ✅ Resposta recebida: "${responseText.substring(0, 50)}..."`);

        return res.json({
            success: true,
            response: responseText,
            threadId: activeThreadId
        });

    } catch (error) {
        console.error('❌ Erro no chat:', error.message);
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/chat/create-thread
 * Cria uma nova thread de conversa
 * 
 * Response: { success, threadId }
 */
router.post('/create-thread', async (req, res) => {
    try {
        console.log('📝 Criando nova thread de chat...');
        const thread = await assistantsClient.beta.threads.create();

        console.log(`✅ Thread criada: ${thread.id}`);
        return res.json({
            success: true,
            threadId: thread.id
        });

    } catch (error) {
        console.error('❌ Erro ao criar thread:', error.message);
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

export default router;
