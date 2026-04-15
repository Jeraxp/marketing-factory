/**
 * NEXUS SIMPLE RAG - MVP Edition
 * 
 * Base de vendas, conversação e chatbots (custo $0)
 * SPIN Selling, Cialdini, Carnegie, Conversational Design
 * 
 * @author TAILA ASI 2.0 SSM
 * @date 2025-12-30
 */

const salesKnowledge = {
    // SPIN SELLING (Neil Rackham)
    'spin-situacao': 'SPIN - Situação: Perguntas para entender contexto atual. Ex: "Quantos funcionários?", "Qual processo atual?", "Há quanto tempo usa X?". Não abuse: cliente se irrita com muitas perguntas óbvias.',

    'spin-problema': 'SPIN - Problema: Perguntas que revelam dificuldades. Ex: "Quanto tempo perde com Y?", "Já teve problema com Z?". Cliente descobre problemas ao responder.',

    'spin-implicacao': 'SPIN - Implicação: Amplifica consequências do problema. Ex: "Se não resolver, o que acontece?", "Quanto isso custa por mês?", "Como afeta crescimento?". Cria urgência.',

    'spin-necessidade': 'SPIN - Necessidade de Solução: Cliente verbaliza que precisa resolver. Ex: "Seria útil ter X?", "Como ajudaria se Y?". Cliente vende para si mesmo.',

    'spin-vendas-complexas': 'SPIN para Vendas Complexas: Quanto maior o ticket, mais importante SPIN. Vendas simples (baixo valor): mostre produto. Vendas complexas (alto valor): faça cliente descobrir necessidade.',

    // CARNEGIE (Como Fazer Amigos e Influenciar Pessoas)
    'carnegie-nome': 'Use o Nome da Pessoa (Carnegie): Som mais doce é o próprio nome. Em chatbot: use nome várias vezes, mas não exagere.',

    'carnegie-interesse': 'Interesse Genuíno (Carnegie): Fale sobre interesses do outro, não seus. Chatbot deve perguntar sobre negócio do cliente, não falar só de si.',

    'carnegie-sorrir': 'Sorriso (Carnegie): Humaniza interação. Em chatbot: use emojis sutis (👋, ✅) para criar calor, mas não pareça desesperad.',

    'carnegie-ouvir': 'Ouça Mais, Fale Menos (Carnegie): Pessoas amam falar de si. Chatbot deve fazer perguntas abertas e deixar cliente se expressar.',

    'carnegie-admitir-erro': 'Admita Erros Rapidamente (Carnegie): Se chatbot não souber resposta, seja honesto. "Não tenho essa informação, mas posso conectar você com especialista".',

    // CIALDINI (aplicado a vendas)
    'cialdini-social-proof-vendas': 'Prova Social em Vendas: "500 empresas usam", "Maria da Empresa X recuperou R$ 2M". Específico > genérico. Use cases do mesmo segmento do prospect.',

    'cialdini-escassez-vendas': 'Escassez em Vendas: "Últimas 3 vagas este mês", "Oferta até sexta". LEGÍTIMA, não falsa. Quebra confiança se mente.',

    'cialdini-reciprocidade-vendas': 'Reciprocidade em Vendas: Dê valor antes de pedir algo. Diagnóstico gratuito, consultoria grátis, report exclusivo. Cria dívida psicológica.',

    // CONVERSATIONAL DESIGN
    'conv-micro-copy': 'Micro-copy: Pequenos textos fazem diferença. "Enviar" vs "Falar com especialista". "Erro" vs "Ops, algo deu errado 😅". Humanize.',

    'conv-turn-taking': 'Turn-taking: Alterne turnos (bot fala → usuário responde). Evite mensagens longas. Quebre em 2-3 mensagens curtas.',

    'conv-progressive-disclosure': 'Progressive Disclosure: Revele informação aos poucos. Não despeje tudo de uma vez. Faça usuário pedir mais.',

    'conv-erro-recovery': 'Recuperação de Erro: Quando não entender, ofereça alternativas. "Não entendi. Você quer falar sobre [A], [B] ou [C]?"',

    'conv-personalidade': 'Personalidade do Bot: Defina tom (formal/casual, técnico/acessível). Mantenha consistência. RCA Advogados = sério mas acessível, não juridiquês.',

    // OBJEÇÕES
    'objecao-preco': 'Objeção Preço: Não defenda, ressignifique. "Investimento alto" → "Comparado ao custo de não resolver?" Foque em ROI, não preço.',

    'objecao-tempo': 'Objeção Tempo: "Não tenho tempo agora" → "Entendo. Por isso nossa consultoria é de 15min. Melhor perder 15min agora ou meses tentando resolver sozinho?"',

    'objecao-autoridade': 'Objeção Autoridade: "Preciso falar com sócio" → "Perfeito! O que você acha que ele perguntaria? Assim preparo material específico."',

    // FECHAMENTO
    'fechamento-assumptive': 'Fechamento Assumptivo: Age como se venda já aconteceu. "Quando prefere reunião, terça ou quinta?" (não "quer reunião?").',

    'fechamento-alternativa': 'Fechamento Alternativa: Dê 2 opções, ambas levam a venda. "Plano anual ou semestral?" (não "quer comprar?").',

    'fechamento-silence': 'Poder do Silêncio: Após pergunta de fechamento, CALE. Primeiro que falar perde. Em chatbot: aguarde resposta sem enviar mais mensagens.',

    // QUALIFICAÇÃO
    'qualificacao-bant': 'BANT: Budget (tem orçamento?), Authority (decide?), Need (tem necessidade real?), Timeline (quando precisa?). Qualifique antes de investir tempo.',

    'qualificacao-red-flags': 'Red Flags: "Só quero preço", "Mande proposta", "Vou comparar". Provavelmente não vai comprar. Qualifique ou desqualifique rápido.',

    // FOLLOW-UP
    'followup-timing': 'Timing Follow-up: 1º (1 dia depois), 2º (3 dias), 3º (1 semana), 4º (2 semanas). Depois disso, ou desqualifica ou coloca em nurturing.',

    'followup-valor': 'Follow-up com Valor: Não "só checando". Envie algo útil: artigo relevante, case similar, insight de mercado.'
};

/**
 * Busca RAG simples
 */
export async function querySalesRAG(query, nResults = 2) {
    try {
        console.log(`💼 Sales RAG (Simple): Buscando "${query.substring(0, 50)}..." (top ${nResults})`);

        const queryLower = query.toLowerCase();
        const scored = [];

        for (const [key, content] of Object.entries(salesKnowledge)) {
            let score = 0;
            const queryWords = queryLower.split(/\s+/).filter(w => w.length > 3);
            
            for (const word of queryWords) {
                if (content.toLowerCase().includes(word)) score += 2;
                if (key.toLowerCase().includes(word)) score += 5;
            }

            if (score > 0) {
                scored.push({ content, score });
            }
        }

        scored.sort((a, b) => b.score - a.score);
        const results = scored.slice(0, nResults).map(r => r.content);

        console.log(`✅ Sales RAG: ${results.length} documentos encontrados`);
        return results;

    } catch (error) {
        console.error('❌ Erro na busca Sales RAG:', error.message);
        return [];
    }
}

export default { querySalesRAG };
