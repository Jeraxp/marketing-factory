# 🧪 GUIA DE TESTE: FRONTEND TASK COINS

Vamos validar se a tela linda que você viu está conectada "de verdade" com o motor do Asaas.

## 1. Verificação Inicial

Certifique-se de que seus terminais locais estão rodando:

- **Backend**: Porta 3000 (conectado ao Asaas Sandbox)
- **Frontend**: Porta 5173 (acessível no navegador)

## 2. O Teste do "Motor" 🏎️

Siga estes passos na aplicação:

### Passo 1: Saldo Inicial

1. Acesse o Painel.
2. Vá para a aba **Task Coins**.
3. **O que deve acontecer**:
   - O "Saldo" deve aparecer (provavelmente 0 TC).
   - Não deve ficar "carregando" infinitamente.
   - O status deve ser "Sem saldo" (vermelho) ou "Ativo" (verde).
   - *Se aparecer números, o frontend já conversou com o backend!*

### Passo 2: Teste de Compra (Checkout)

1. Escolha o **Pack 100 TC** (R$ 397,00).
2. Clique em **"Comprar Pack"**.
3. **O que deve acontecer**:
   - Uma nova aba deve abrir.
   - A URL deve ser `sandbox.asaas.com`.
   - Você deve ver a tela de pagamento do Asaas com o valor correto.

### Passo 3: Cupom (O "Pulo do Gato")

1. Volte para o Taskdun.
2. No campo de cupom, digite: `JERA50`.
3. Clique em **Aplicar**.
4. **O que deve acontecer**:
   - Mensagem verde: "Cupom válido! 50% de desconto".
   - Os preços dos packs devem cair pela metade (R$ 198,50).

## 3. Resultado Esperado

Se tudo isso funcionar, sua Simbiose Financeira está **COMPLETA**!
A UI (Task Coins) fala com a API (Billing) que fala com o Banco (Asaas).

**Me conte: O checkout abriu?** 🚀
