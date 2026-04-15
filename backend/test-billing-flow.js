/**
 * Teste de Fluxo Completo de Billing
 * 
 * Simula:
 * 1. Criação de usuário de teste
 * 2. Checkout de pack de Task Coins
 * 3. Webhook de pagamento confirmado
 * 4. Crédito de coins
 * 5. Dedução de coins (P.E.N.S.E.)
 * 6. Aplicação de cupom
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
    listPlans,
    getBillingSnapshotForUser,
    getTaskCoinsBalance,
    checkSufficientBalance,
    createTaskCoinPackCheckout,
    handleAsaasWebhook,
    validateCoupon,
    deductTaskCoins,
    PENSE_COST_TC
} from './src/services/billing.service.js';
import { findUserById, registerUser, updateUserById } from './src/services/auth.service.js';

const TEST_USER_EMAIL = 'teste-billing@taskdun.local';

async function cleanupTestData() {
    console.log('\n🧹 Limpando dados de teste anteriores...\n');

    // Remover billing files de teste
    const billingDir = path.join(process.cwd(), 'data', 'billing');
    if (fs.existsSync(billingDir)) {
        const files = fs.readdirSync(billingDir);
        for (const file of files) {
            if (file.includes('teste') || file.includes('test')) {
                fs.unlinkSync(path.join(billingDir, file));
                console.log(`✅ Arquivo removido: ${file}`);
            }
        }
    }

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
                    console.log(`✅ Usuário de teste removido: ${TEST_USER_EMAIL}`);
                }
            }
        }
    }
}

async function testBillingFlow() {
    console.log('\n🚀 TESTE DE FLUXO COMPLETO DE BILLING\n');
    console.log('='.repeat(70));

    try {
        // Cleanup
        await cleanupTestData();

        // 1. Criar usuário de teste
        console.log('\n1️⃣  Criando usuário de teste...\n');

        const registerResult = await registerUser({
            name: 'Usuário Teste Billing',
            email: TEST_USER_EMAIL,
            password: 'senha-teste-123',
            company_name: 'Taskdun Test Co.',
            cpf_cnpj: '00000000000',
            phone: '48999999999',
            role: 'taskdunner'
        });

        if (!registerResult.success) {
            throw new Error(`Falha ao criar usuário: ${registerResult.error}`);
        }

        const testUser = registerResult.user;

        console.log(`✅ Usuário criado:`, {
            id: testUser.id,
            email: testUser.email,
            task_coins: testUser.task_coins
        });

        const userId = testUser.id;

        // 2. Listar catálogo
        console.log('\n2️⃣  Consultando catálogo de planos...\n');

        const catalog = listPlans();
        console.log(`✅ Catálogo carregado:`);
        console.log(`   Packs disponíveis: ${catalog.taskCoins.packs.length}`);
        console.log(`   Planos SaaS: ${catalog.taskCoins.subscriptions.length}`);
        console.log(`   Pack 100: R$ ${catalog.taskCoins.packs[0].priceBrl} (${catalog.taskCoins.packs[0].discountPct}% off)`);

        // 3. Validar cupom JERA50
        console.log('\n3️⃣  Testando sistema de cupons...\n');

        const couponValidation = validateCoupon(userId, 'JERA50');
        console.log(`✅ Cupom JERA50 validado:`, {
            valid: couponValidation.valid,
            discountPct: couponValidation.discountPct,
            description: couponValidation.description
        });

        // 4. Criar checkout de pack com cupom
        console.log('\n4️⃣  Criando checkout de Pack 100 com cupom JERA50...\n');

        const checkout = await createTaskCoinPackCheckout({
            userId,
            packId: 'PACK_100',
            couponCode: 'JERA50'
        });

        console.log(`✅ Checkout criado:`, {
            checkoutId: checkout.checkoutId,
            packId: checkout.packId,
            amount: checkout.amount,
            originalValue: checkout.originalValue,
            value: checkout.value,
            discountAmount: checkout.discountAmount,
            checkoutUrl: checkout.checkoutUrl.substring(0, 50) + '...'
        });

        // 5. Simular webhook de pagamento confirmado
        console.log('\n5️⃣  Simulando webhook de pagamento confirmado...\n');

        // Extrair paymentLinkId do billing
        const billingPath = path.join(process.cwd(), 'data', 'billing', `billing_${userId}.json`);
        const billing = JSON.parse(fs.readFileSync(billingPath, 'utf-8'));
        const paymentLinkId = billing.pendingCreditPurchase.paymentLinkId;

        const webhookPayload = {
            id: crypto.randomUUID(),
            event: 'PAYMENT_CONFIRMED',
            payment: {
                id: crypto.randomUUID(),
                paymentLink: paymentLinkId,
                customer: crypto.randomUUID(),
                value: checkout.value,
                status: 'CONFIRMED',
                billingType: 'PIX',
                confirmedDate: new Date().toISOString()
            }
        };

        const webhookResult = await handleAsaasWebhook({
            headers: {
                'asaas-access-token': process.env.ASAAS_WEBHOOK_TOKEN
            },
            payload: webhookPayload
        });

        console.log(`✅ Webhook processado:`, {
            status: webhookResult.status,
            userId: webhookResult.userId,
            eventType: webhookResult.eventType,
            applied: webhookResult.applied
        });

        // 6. Verificar saldo creditado
        console.log('\n6️⃣  Verificando saldo de Task Coins...\n');

        const balance = getTaskCoinsBalance(userId);
        const balanceCheck = checkSufficientBalance(userId, PENSE_COST_TC);

        console.log(`✅ Saldo atualizado:`, {
            taskCoinsBalance: balance,
            pensesAvailable: Math.floor(balance / PENSE_COST_TC),
            canRunPense: balanceCheck.sufficient
        });

        if (balance !== 100) {
            throw new Error(`Saldo incorreto! Esperado: 100 TC, Atual: ${balance} TC`);
        }

        // 7. Testar dedução de Task Coins
        console.log('\n7️⃣  Testando dedução de Task Coins (P.E.N.S.E.)...\n');

        const deduction = deductTaskCoins(userId, PENSE_COST_TC, 'test_pense_execution');
        console.log(`✅ Dedução realizada:`, {
            deducted: deduction.deducted,
            newBalance: deduction.newBalance,
            transactionId: deduction.transactionId
        });

        if (deduction.newBalance !== 0) {
            throw new Error(`Saldo após dedução incorreto! Esperado: 0 TC, Atual: ${deduction.newBalance} TC`);
        }

        // 8. Testar erro de saldo insuficiente
        console.log('\n8️⃣  Testando erro de saldo insuficiente...\n');

        try {
            deductTaskCoins(userId, PENSE_COST_TC, 'test_should_fail');
            throw new Error('Dedução deveria ter falhado com saldo insuficiente!');
        } catch (error) {
            if (error.message.includes('Saldo insuficiente')) {
                console.log(`✅ Erro de saldo insuficiente corretamente capturado:`, {
                    error: error.message.substring(0, 100) + '...'
                });
            } else {
                throw error;
            }
        }

        // 9. Testar idempotência de webhook
        console.log('\n9️⃣  Testando idempotência de webhook (replay attack)...\n');

        const webhookReplay = await handleAsaasWebhook({
            headers: {
                'asaas-access-token': process.env.ASAAS_WEBHOOK_TOKEN
            },
            payload: webhookPayload // mesmo payload
        });

        console.log(`✅ Webhook duplicado ignorado:`, {
            status: webhookReplay.status,
            reason: webhookReplay.reason || 'duplicate'
        });

        if (webhookReplay.status !== 'ignored') {
            throw new Error('Idempotência falhou! Webhook duplicado não foi ignorado.');
        }

        // 10. Testar segunda compra com cupom já usado
        console.log('\n🔟 Testando cupom já utilizado...\n');

        const couponRevalidation = validateCoupon(userId, 'JERA50');
        console.log(`✅ Cupom rejeitado corretamente:`, {
            valid: couponRevalidation.valid,
            reason: couponRevalidation.reason
        });

        if (couponRevalidation.valid) {
            throw new Error('Cupom deveria estar inválido após uso!');
        }

        // RESUMO FINAL
        console.log('\n' + '='.repeat(70));
        console.log('\n✅ TODOS OS TESTES PASSARAM COM SUCESSO! 🎉\n');
        console.log('Validações completadas:');
        console.log('  ✅ Criação de usuário');
        console.log('  ✅ Validação de cupom');
        console.log('  ✅ Checkout de pack com desconto');
        console.log('  ✅ Webhook de pagamento');
        console.log('  ✅ Crédito de Task Coins');
        console.log('  ✅ Dedução de Task Coins');
        console.log('  ✅ Erro de saldo insuficiente');
        console.log('  ✅ Idempotência de webhook');
        console.log('  ✅ Proteção de cupom (uso único)');
        console.log('\n🚀 Sistema de billing está FUNCIONANDO PERFEITAMENTE!\n');

    } catch (error) {
        console.error('\n❌ ERRO NO TESTE:\n');
        console.error(error.message);
        console.error('\nStack trace:', error.stack);
        process.exit(1);
    }
}

// Executar teste
testBillingFlow().catch(err => {
    console.error('Erro não tratado:', err);
    process.exit(1);
});
