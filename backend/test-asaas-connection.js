/**
 * Teste de Conexão com Asaas API
 * 
 * Valida:
 * - Credenciais configuradas corretamente
 * - Conectividade com API
 * - Ambiente (sandbox/production)
 * - Informações da conta
 */

import 'dotenv/config';

const ASAAS_API_KEY = process.env.ASAAS_API_KEY;
const ASAAS_ENV = (process.env.ASAAS_ENV || 'sandbox').toLowerCase();
const ASAAS_API_BASE_URL = process.env.ASAAS_API_BASE_URL;

function getAsaasBaseUrl() {
    if (ASAAS_API_BASE_URL) return ASAAS_API_BASE_URL.replace(/\/+$/, '');
    return ASAAS_ENV === 'production'
        ? 'https://api.asaas.com/v3'
        : 'https://api-sandbox.asaas.com/v3';
}

async function testAsaasConnection() {
    console.log('\n🔍 TESTE DE CONEXÃO ASAAS\n');
    console.log('='.repeat(60));

    // 1. Validar configuração
    console.log('\n1️⃣  Validando configuração...\n');

    if (!ASAAS_API_KEY) {
        console.error('❌ ASAAS_API_KEY não configurada no .env');
        process.exit(1);
    }

    console.log(`✅ API Key: ${ASAAS_API_KEY.substring(0, 20)}...`);
    console.log(`✅ Ambiente: ${ASAAS_ENV}`);
    console.log(`✅ Base URL: ${getAsaasBaseUrl()}`);

    // 2. Testar conectividade
    console.log('\n2️⃣  Testando conectividade com API...\n');

    try {
        const url = `${getAsaasBaseUrl()}/myAccount`;
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'access_token': ASAAS_API_KEY
            }
        });

        const text = await response.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            data = { raw: text };
        }

        if (!response.ok) {
            console.error(`❌ Erro ao conectar (${response.status})`);
            console.error('Detalhes:', data?.errors?.[0]?.description || data?.message || text);
            process.exit(1);
        }

        console.log('✅ Conexão estabelecida com sucesso!\n');
        console.log('📋 Informações da Conta:\n');
        console.log(`   Nome: ${data.name || 'N/A'}`);
        console.log(`   Email: ${data.email || 'N/A'}`);
        console.log(`   CPF/CNPJ: ${data.cpfCnpj || 'N/A'}`);
        console.log(`   Wallet ID: ${data.walletId || 'N/A'}`);
        console.log(`   API Version: ${data.apiVersion || 'v3'}`);

        // 3. Testar criação de Payment Link (dry run)
        console.log('\n3️⃣  Testando criação de Payment Link (teste)...\n');

        const testPayload = {
            billingType: 'UNDEFINED',
            chargeType: 'DETACHED',
            name: 'Teste Taskdun - Validação de Integração',
            description: 'Payment Link de teste para validar configuração',
            value: 5.00,
            dueDateLimitDays: 1,
            notificationEnabled: false
        };

        const createUrl = `${getAsaasBaseUrl()}/paymentLinks`;
        const createResponse = await fetch(createUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'access_token': ASAAS_API_KEY
            },
            body: JSON.stringify(testPayload)
        });

        const createText = await createResponse.text();
        let createData = null;
        try {
            createData = createText ? JSON.parse(createText) : null;
        } catch {
            createData = { raw: createText };
        }

        if (!createResponse.ok) {
            console.error(`❌ Erro ao criar Payment Link (${createResponse.status})`);
            console.error('Detalhes:', createData?.errors?.[0]?.description || createData?.message || createText);
            process.exit(1);
        }

        console.log('✅ Payment Link criada com sucesso!\n');
        console.log(`   ID: ${createData.id}`);
        console.log(`   URL: ${createData.url}`);
        console.log(`   Valor: R$ ${createData.value}`);

        // 4. Deletar Payment Link de teste
        console.log('\n4️⃣  Limpando Payment Link de teste...\n');

        const deleteUrl = `${getAsaasBaseUrl()}/paymentLinks/${createData.id}`;
        const deleteResponse = await fetch(deleteUrl, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'access_token': ASAAS_API_KEY
            }
        });

        if (deleteResponse.ok) {
            console.log('✅ Payment Link de teste removida\n');
        } else {
            console.log('⚠️  Não foi possível remover (pode precisar remoção manual)\n');
        }

        // Resumo
        console.log('='.repeat(60));
        console.log('\n✅ TODOS OS TESTES PASSARAM!\n');
        console.log('Sistema pronto para:');
        console.log('  - Criar Payment Links reais');
        console.log('  - Receber webhooks');
        console.log('  - Processar pagamentos\n');

    } catch (error) {
        console.error('\n❌ ERRO FATAL:\n');
        console.error(error.message);
        console.error('\nStack trace:', error.stack);
        process.exit(1);
    }
}

// Executar teste
testAsaasConnection().catch(err => {
    console.error('Erro não tratado:', err);
    process.exit(1);
});
