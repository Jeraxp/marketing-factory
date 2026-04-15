/**
 * Teste End-to-End: Task Mapping → Billing → Orquestração
 * 
 * Valida:
 * 1. Usuário com saldo suficiente → execução bem-sucedida
 * 2. Usuário com saldo insuficiente → erro bloqueado
 * 3. Dedução correta de Task Coins
 * 4. Atualização de saldo após execução
 */

import 'dotenv/config';
import { orchestrateAlcateia } from './src/services/simbiose-orchestrator.service.js';
import { registerUser, findUserById } from './src/services/auth.service.js';
import { getTaskCoinsBalance, createTaskCoinPackCheckout, handleAsaasWebhook, PENSE_COST_TC } from './src/services/billing.service.js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const TEST_USER_EMAIL = 'teste-orchestration@taskdun.local';

// Task Mapping de teste (Tech Solutions)
const MOCK_TASK_MAPPING = {
    nome_empresa: 'Tech Solutions',
    segmento: 'Tecnologia',
    produto_servico: 'Software de gestão empresarial',
    objetivo_campanha: 'Aumentar vendas B2B',
    publico_alvo: 'Gestores de médias empresas',
    diferenciais: 'Integração simples, suporte 24/7',
    tom_comunicacao: 'Profissional e confiável',
    palavras_chave: 'gestão, eficiência, automação',
    objecoes_comuns: 'Preço alto, complexidade',
    resultados_desejados: 'Aumento de 30% nas demos',
    restricoes: 'Sem mencionar concorrentes',
    clientId: `test-${Date.now()}`
};

async function cleanup() {
    console.log('\n🧹 Limpando dados de teste...\n');

    // Remover usuário de teste
    const usersDir = path.join(process.cwd(), 'data', 'users');
    if (fs.existsSync(usersDir)) {
        const files = fs.readdirSync(usersDir);
        for (const file of files) {
            if (file.endsWith('.json')) {
                const filePath = path.join(usersDir, file);
                const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
                if (data.email === TEST_USER_EMAIL) {
                    fs.unlinkSync(filePath);
                    console.log(`✅ Usuário removido: ${TEST_USER_EMAIL}`);
                }
            }
        }
    }

    // Remover billing files
    const billingDir = path.join(process.cwd(), 'data', 'billing');
    if (fs.existsSync(billingDir)) {
        const files = fs.readdirSync(billingDir);
        for (const file of files) {
            if (file.includes('test-orchestration')) {
                fs.unlinkSync(path.join(billingDir, file));
                console.log(`✅ Billing file removido: ${file}`);
            }
        }
    }
}

async function testOrchestrationBilling() {
    console.log('\n🧪 TESTE END-TO-END: TASK MAPPING → BILLING → ORQUESTRAÇÃO\n');
    console.log('='.repeat(80));

    try {
        await cleanup();

        // ========================================
        // TESTE 1: Usuário sem saldo (deve falhar)
        // ========================================
        console.log('\n📌 TESTE 1: Usuário sem saldo (deve bloquear execução)\n');

        const user1Result = await registerUser({
            name: 'Teste Orquestração - Sem Saldo',
            email: TEST_USER_EMAIL,
            password: 'senha123',
            company_name: 'Test Co.',
            cpf_cnpj: '00000000000',
            role: 'taskdunner'
        });

        if (!user1Result.success) {
            throw new Error(`Falha ao criar usuário: ${user1Result.error}`);
        }

        const user1 = user1Result.user;
        console.log(`✅ Usuário criado: ${user1.email}`);
        console.log(`   Saldo inicial: ${user1.task_coins} TC\n`);

        try {
            await orchestrateAlcateia(MOCK_TASK_MAPPING, user1.id);
            throw new Error('❌ FALHA: Orquestração deveria ter sido bloqueada!');
        } catch (error) {
            if (error.message.includes('Saldo insuficiente')) {
                console.log(`✅ Orquestração bloqueada corretamente:`);
                console.log(`   ${error.message.substring(0, 150)}...\n`);
            } else {
                throw error;
            }
        }

        // ========================================
        // TESTE 2: Creditar coins e executar
        // ========================================
        console.log('\n📌 TESTE 2: Creditando 100 TC e executando orquestração\n');

        // Simular compra de pack (sem criar Payment Link real)
        const checkout = await createTaskCoinPackCheckout({
            userId: user1.id,
            packId: 'PACK_100'
        });
        console.log(`✅ Checkout criado: ${checkout.checkoutId}`);

        // Simular webhook de pagamento confirmado
        const billingPath = path.join(process.cwd(), 'data', 'billing', `billing_${user1.id}.json`);
        const billing = JSON.parse(fs.readFileSync(billingPath, 'utf-8'));
        const paymentLinkId = billing.pendingCreditPurchase.paymentLinkId;

        const webhookPayload = {
            id: crypto.randomUUID(),
            event: 'PAYMENT_CONFIRMED',
            payment: {
                id: crypto.randomUUID(),
                paymentLink: paymentLinkId,
                value: 397.00,
                status: 'CONFIRMED',
                billingType: 'PIX'
            }
        };

        await handleAsaasWebhook({
            headers: { 'asaas-access-token': process.env.ASAAS_WEBHOOK_TOKEN },
            payload: webhookPayload
        });

        const balanceBefore = getTaskCoinsBalance(user1.id);
        console.log(`✅ Pagamento confirmado. Saldo: ${balanceBefore} TC\n`);

        if (balanceBefore !== 100) {
            throw new Error(`Saldo incorreto! Esperado: 100 TC, Atual: ${balanceBefore} TC`);
        }

        // ========================================
        // TESTE 3: Executar orquestração completa
        // ========================================
        console.log('\n📌 TESTE 3: Executando orquestração completa (REAL)\n');
        console.log('⚠️  ATENÇÃO: Este teste vai chamar os agentes reais (Dunner, Taskelangelo, Nexus)');
        console.log('⚠️  Custos estimados: ~$0.10 + imagens\n');

        const orchestrationResult = await orchestrateAlcateia(MOCK_TASK_MAPPING, user1.id);

        console.log('\n🎉 ORQUESTRAÇÃO CONCLUÍDA!\n');

        // ========================================
        // TESTE 4: Validar dedução de Task Coins
        // ========================================
        console.log('\n📌 TESTE 4: Validando dedução de Task Coins\n');

        const balanceAfter = getTaskCoinsBalance(user1.id);
        const expectedBalance = balanceBefore - PENSE_COST_TC;

        console.log(`   Saldo antes: ${balanceBefore} TC`);
        console.log(`   Dedução: -${PENSE_COST_TC} TC`);
        console.log(`   Saldo depois: ${balanceAfter} TC`);
        console.log(`   Esperado: ${expectedBalance} TC\n`);

        if (balanceAfter !== expectedBalance) {
            throw new Error(`Dedução incorreta! Esperado: ${expectedBalance} TC, Atual: ${balanceAfter} TC`);
        }

        console.log(`✅ Dedução validada corretamente!\n`);

        // ========================================
        // TESTE 5: Validar outputs da orquestração
        // ========================================
        console.log('\n📌 TESTE 5: Validando outputs da orquestração\n');

        if (!orchestrationResult.success) {
            throw new Error('Orquestração retornou success: false!');
        }

        console.log(`✅ Orquestração bem-sucedida`);
        console.log(`   Cliente ID: ${orchestrationResult.cliente.id}`);
        console.log(`   Cliente Nome: ${orchestrationResult.cliente.nome_empresa}`);
        console.log(`   Tempo total: ${orchestrationResult.metricas.tempo_total}s`);
        console.log(`   Custo estimado: $${orchestrationResult.metricas.custo_estimado}`);
        console.log(`   Imagens geradas: ${orchestrationResult.metricas.imagens_geradas}`);
        console.log(`   Chatbot gerado: ${orchestrationResult.metricas.chatbot_gerado ? 'Sim' : 'Não'}\n`);

        // Validar outputs frontend
        const { pense, tvid, chatbot, creative_pack } = orchestrationResult.frontend;

        if (!pense) throw new Error('Frontend.pense não gerado!');
        if (!tvid) throw new Error('Frontend.tvid não gerado!');
        if (!chatbot) throw new Error('Frontend.chatbot não gerado!');

        console.log(`✅ Outputs frontend validados:`);
        console.log(`   - P.E.N.S.E.: ${Object.keys(pense).length} seções`);
        console.log(`   - TVID: ${Object.keys(tvid).length} elementos`);
        console.log(`   - Chatbot: ${chatbot.data?.chatbot_config ? 'configurado' : 'dados presentes'}`);
        if (creative_pack) {
            console.log(`   - Creative Pack: ${creative_pack.cards?.length || 0} cards`);
        }

        // RESUMO FINAL
        console.log('\n' + '='.repeat(80));
        console.log('\n✅ TODOS OS TESTES PASSARAM COM SUCESSO! 🎉\n');
        console.log('Validações completadas:');
        console.log('  ✅ Bloqueio de orquestração sem saldo');
        console.log('  ✅ Crédito de Task Coins via webhook');
        console.log('  ✅ Orquestração completa executada');
        console.log('  ✅ Dedução correta de Task Coins');
        console.log('  ✅ Outputs frontend gerados corretamente\n');
        console.log('🚀 Sistema de Billing + Orquestração INTEGRADO e FUNCIONANDO!\n');

    } catch (error) {
        console.error('\n❌ ERRO NO TESTE:\n');
        console.error(error.message);
        console.error('\nStack trace:', error.stack);
        process.exit(1);
    }
}

// Executar teste
testOrchestrationBilling().catch(err => {
    console.error('Erro não tratado:', err);
    process.exit(1);
});
