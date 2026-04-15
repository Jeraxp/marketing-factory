/**
 * Sales RAG - Base de conhecimento de vendas da Fluxen
 * 11 livros mestres sobre persuasão, vendas e conversational design
 */

const salesKnowledge = {
    // PERSUASÃO E INFLUÊNCIA
    'armas-persuasao': `
        As 6 Armas da Persuasão (Robert Cialdini):
        1. RECIPROCIDADE: Pessoas sentem necessidade de retribuir favores
        2. COMPROMISSO E COERÊNCIA: Pessoas agem consistente com compromissos anteriores
        3. APROVAÇÃO SOCIAL: Pessoas seguem o que outros fazem
        4. AFEIÇÃO: Pessoas dizem sim para quem gostam
        5. AUTORIDADE: Pessoas obedecem figuras de autoridade
        6. ESCASSEZ: Pessoas valorizam mais o que é raro ou limitado
        
        Aplicação em vendas: Use esses gatilhos de forma ética para aumentar conversão.
    `,

    'armas-persuasao-2': `
        As Armas da Persuasão 2.0 (Cialdini - Atualizado):
        7ª Arma: UNIDADE - Pessoas dizem sim para quem compartilha identidade
        
        Atualizações digitais:
        - Prova social online (reviews, testemunhos)
        - Escassez digital (vagas limitadas, timer)
        - Autoridade via conteúdo (blog, vídeos, cases)
    `,

    'como-fazer-amigos': `
        Como Fazer Amigos e Influenciar Pessoas (Dale Carnegie):
        
        Princípios fundamentais:
        1. Não critique, não condene, não se queixe
        2. Elogie honesta e sinceramente
        3. Desperte no outro um desejo ardente
        4. Interesse-se genuinamente pelos outros
        5. Sorria (mesmo em texto, use tom positivo)
        6. Lembre-se do nome das pessoas
        7. Seja um bom ouvinte (faça perguntas)
        8. Fale sobre os interesses do outro
        9. Faça o outro sentir-se importante
        
        Em chatbots: Personalize, ouça (perguntas), valorize o lead.
    `,

    // VENDAS ESTRATÉGICAS
    'spin-selling': `
        SPIN Selling - Metodologia de Vendas Consultivas:
        
        As 4 Etapas do SPIN:
        
        1. SITUAÇÃO (Situation):
           - Perguntas sobre contexto atual do cliente
           - Exemplo: "Qual o faturamento mensal da sua empresa?"
           - Objetivo: Entender o cenário
        
        2. PROBLEMA (Problem):
           - Perguntas sobre dificuldades e desafios
           - Exemplo: "Quais os maiores desafios tributários que enfrenta?"
           - Objetivo: Identificar dores
        
        3. IMPLICAÇÃO (Implication):
           - Perguntas sobre consequências dos problemas
           - Exemplo: "Quanto você estima perder em impostos desnecessários?"
           - Objetivo: Amplificar a dor
        
        4. NECESSIDADE DE SOLUÇÃO (Need-Payoff):
           - Perguntas sobre valor da solução
           - Exemplo: "Como seria economizar 50% em tributos com segurança jurídica?"
           - Objetivo: Criar desejo pela solução
        
        Regra de ouro: 70% perguntas, 30% apresentação.
    `,

    'pense-kit': `
        P.E.N.S.E. - Plano Estratégico de Neuromarketing:
        
        Framework Taskdun para estratégia de marketing:
        - Análise de mercado (Oceano Azul vs Vermelho)
        - Elemento Disruptivo (Big Idea)
        - Posicionamento único
        - Identidade de marca (arquétipo, tom de voz)
        - Mensagens-chave
        - Diretrizes criativas
        - Estratégia de conversão
        
        O chatbot deve refletir toda essa estratégia na conversação.
    `,

    // DESIGN DE CONVERSAÇÃO
    'conversational-ai': `
        Conversational AI Chatbots That Work:
        
        Princípios de chatbots eficazes:
        1. CLAREZA: Seja direto, evite ambiguidade
        2. BREVIDADE: Mensagens curtas (2-3 linhas)
        3. PERSONALIZAÇÃO: Use o nome, contexto anterior
        4. EMPATIA: Reconheça emoções, valide sentimentos
        5. PROGRESSÃO: Cada mensagem tem objetivo claro
        6. FALLBACK: Sempre tenha plano B se não entender
        
        Estrutura de conversa:
        - Abertura (boas-vindas + propósito)
        - Qualificação (perguntas estratégicas)
        - Apresentação (solução personalizada)
        - Objeções (tratamento empático)
        - Fechamento (CTA claro)
    `,

    'conversational-design': `
        Conversational Design - Princípios:
        
        1. COOPERAÇÃO: Seja relevante, claro, verdadeiro
        2. CONTEXTO: Lembre-se do que foi dito antes
        3. RAPIDEZ: Responda rápido (ou avise que vai demorar)
        4. VARIEDADE: Varie respostas, evite repetição
        5. ERRO GRACIOSO: Quando errar, admita e corrija
        6. PERSONALIDADE: Tenha voz consistente
        
        Fluxo de conversa ideal:
        - Início: Estabeleça rapport
        - Meio: Descubra necessidades (SPIN)
        - Fim: Guie para ação
    `,

    'conversations-with-things': `
        Conversations with Things (Evanhoe & Deibel):
        
        Princípios de interfaces conversacionais:
        - NATURALIDADE: Fale como humano, não como robô
        - ANTECIPAÇÃO: Preveja próximas perguntas
        - CONFIRMAÇÃO: Confirme entendimento antes de avançar
        - RECUPERAÇÃO: Permita voltar atrás
        
        Tipos de perguntas:
        - Abertas: "Como posso ajudar?"
        - Fechadas: "Seu faturamento é acima de R$10M?" (Sim/Não)
        - Múltipla escolha: "Qual seu maior desafio? A) X B) Y C) Z"
    `,

    'designing-bots': `
        Designing Bots - Creating Conversational Experiences:
        
        Anatomia de um bot de vendas:
        1. PERSONA: Quem é o bot? (nome, cargo, personalidade)
        2. PROPÓSITO: O que ele faz? (qualificar, vender, suportar)
        3. PERSONALIDADE: Como ele fala? (formal, casual, técnico)
        4. FLUXO: Qual a jornada? (início → meio → fim)
        5. FALLBACKS: O que fazer quando não entende?
        6. HANDOFF: Quando passar para humano?
        
        Boas práticas:
        - Apresente-se logo no início
        - Explique o que você pode fazer
        - Dê opções claras
        - Confirme antes de ações importantes
    `,

    'voice-interfaces': `
        Designing Voice User Interfaces:
        
        Princípios aplicáveis a chatbots de texto:
        1. BREVIDADE: Mensagens curtas e diretas
        2. CLAREZA: Evite jargões, seja simples
        3. CONFIRMAÇÃO: "Entendi que você quer X, correto?"
        4. PROGRESSÃO: Uma pergunta por vez
        5. CONTEXTO: Mantenha histórico da conversa
        
        Estrutura de diálogo:
        - Prompt: Faça a pergunta
        - Escuta: Aguarde resposta
        - Confirmação: Valide entendimento
        - Ação: Execute ou avance
    `,

    // ENGAJAMENTO
    'manifesto-siah': `
        Manifesto SIA&H - Simbiose de Inteligências Artificiais & Humanas:
        
        Filosofia Taskdun:
        - IA não substitui, AMPLIFICA humanos
        - Especialização > Generalização
        - Cada agente tem base RAG curada
        - Framework replicável para qualquer nicho
        - Foco em resultados 3-5x acima da média
        
        Aplicação em chatbots:
        - Bot qualifica, humano fecha
        - Bot disponível 24/7, humano em horário comercial
        - Bot segue metodologia (SPIN), humano improvisa
        - Simbiose perfeita: eficiência + empatia
    `,
};

/**
 * Consulta a base RAG de vendas
 * @param {string} query - Termo de busca
 * @param {number} nResults - Número de resultados
 * @returns {Promise<string[]>} - Contextos relevantes
 */
async function querySalesRAG(query, nResults = 3) {
    const queryLower = query.toLowerCase();
    const results = [];

    // Busca por palavras-chave
    for (const [key, value] of Object.entries(salesKnowledge)) {
        if (queryLower.includes(key.replace(/-/g, ' ')) ||
            value.toLowerCase().includes(queryLower.split(' ')[0]) ||
            queryLower.includes(key.split('-')[0])) {
            results.push(value);
        }
    }

    // Se não encontrou nada específico, retorna contexto geral
    if (results.length === 0) {
        results.push(
            salesKnowledge['spin-selling'],
            salesKnowledge['armas-persuasao'],
            salesKnowledge['conversational-ai'],
            salesKnowledge['manifesto-siah']
        );
    }

    return results.slice(0, nResults);
}

export { salesKnowledge, querySalesRAG };
