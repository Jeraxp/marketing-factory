/**
 * DUNNER SIMPLE RAG - MVP Edition
 * 
 * Busca em base local de conhecimento (custo $0)
 * Ideal para MVP antes de migrar para Azure Search
 * 
 * Base: rag_bases/dunner_rag_base/
 * - Livros de copywriting (Schwartz, Cialdini)
 * - Estratégia (Oceano Azul, Jobs to be Done)
 * - Neuromarketing e persuasão
 * 
 * @author TAILA ASI 2.0 SSM
 * @date 2025-12-30
 */

// BASE DE CONHECIMENTO DO DUNNER
// Extraída dos PDFs da pasta dunner_rag_base
const dunnerKnowledge = {
    // EUGENE SCHWARTZ - Breakthrough Advertising
    'schwartz-awareness': 'Os 5 níveis de consciência do mercado (Schwartz): 1) Mais consciente (conhece produto e quer), 2) Consciente do produto (conhece mas não decidiu), 3) Consciente da solução (sabe que existe solução mas não qual), 4) Consciente do problema (sente dor mas não sabe que há solução), 5) Inconsciente (não sabe que tem problema). Cada nível exige copy diferente.',

    'schwartz-sophistication': 'Estágios de sofisticação do mercado (Schwartz): Stage 1 (faça a declaração direta), Stage 2 (amplifique o claim), Stage 3 (mecanismo único), Stage 4 (experiência da transformação), Stage 5 (identifique com o prospect). Quanto mais maduro o mercado, mais sofisticado precisa ser.',

    'schwartz-mechanism': 'Mecanismo Único (Schwartz): Não basta dizer O QUE o produto faz, precisa explicar COMO. O mecanismo cria credibilidade e diferenciação. Ex: não "emagrece", mas "bloqueia absorção de carboidratos no intestino".',

    // CIALDINI - Armas da Persuasão
    'cialdini-reciprocidade': 'Reciprocidade (Cialdini): Humanos sentem necessidade de retribuir favores. Dê primeiro (conteúdo grátis, amostra, consultoria) para criar obrigação psicológica de retribuir.',

    'cialdini-compromisso': 'Compromisso e Coerência (Cialdini): Pessoas querem ser consistentes com escolhas anteriores. Comece com pequenos commits (baixar ebook, responder quiz) para facilitar compromissos maiores (compra).',

    'cialdini-prova-social': 'Prova Social (Cialdini): Pessoas olham para outros para decidir comportamento correto. Use cases, depoimentos, números de clientes. "500 empresas confiam" > "somos os melhores".',

    'cialdini-autoridade': 'Autoridade (Cialdini): Pessoas obedecem figuras de autoridade. Mostre credenciais, certificações, anos de experiência, publicações, prêmios.',

    'cialdini-escassez': 'Escassez (Cialdini): Valorizam mais o que é raro. "Últimas 3 vagas", "Oferta até sexta". Escassez legítima, não falsa.',

    'cialdini-simpatia': 'Simpatia (Cialdini): Compramos de quem gostamos. Similaridade (somos parecidos), elogios, cooperação para objetivo comum.',

    // OCEANO AZUL (Kim & Mauborgne)
    'oceano-azul': 'Estratégia Oceano Azul: Criar mercados inexplorados (oceano azul) ao invés de competir em mercados saturados (oceano vermelho). Inovação de valor: aumentar valor E reduzir custos simultaneamente. Framework ERAC: Eliminar, Reduzir, Aumentar, Criar.',

    // JOBS TO BE DONE
    'jtbd': 'Jobs to be Done (Christensen): Clientes "contratam" produtos para fazer um trabalho. Não venda furadeira, venda o buraco na parede. Entenda o progresso que o cliente quer fazer na vida dele.',

    // POSITIONING (Ries & Trout)
    'positioning': 'Posicionamento (Ries & Trout): Batalha não é pelo melhor produto, mas pela mente do consumidor. Seja o primeiro, ou crie nova categoria. "Somos a Uber do X" posiciona instantaneamente.',

    // STORYTELLING
    'storytelling-jornada': 'Jornada do Herói em Marketing: Herói (cliente) enfrenta vilão (problema), encontra mentor (sua empresa), recebe arma mágica (seu produto), derrota vilão (resolve problema), retorna transformado (resultado). Cliente é herói, não você.',

    'storytelling-antes-depois': 'Estrutura Antes-Depois-Ponte: ANTES (mundo com o problema), DEPOIS (mundo sem problema), PONTE (seu produto que leva de um para outro). Venda a transformação, não features.',

    // NEUROMARKETING
    'neuromarketing-dor': 'Venda pela dor, não pelo prazer (NeuroMarketing): Cérebro responde 3x mais forte a evitar dor do que ganhar prazer. Mostre o que o cliente PERDE se não agir.',

    'neuromarketing-especificidade': 'Especificidade vende (NeuroMarketing): "Aumente vendas em 37%" > "Aumente vendas". Números específicos parecem reais, redondos parecem inventados.',

    'neuromarketing-contraste': 'Princípio do Contraste: Preço parece menor quando comparado. "De R$ 2.997 por R$ 997" > "R$ 997". Mostre antes e depois.',

    // COPYWRITING
    'headline-4us': 'Headline 4U\'s: Útil (resolve problema real?), Urgente (precisa agir agora?), Único (diferente de outros?), Ultra-específico (promessa clara e mensurável?). Boa headline marca 4/4.',

    'copy-aida': 'Fórmula AIDA: Atenção (headline impactante), Interesse (benefício relevante), Desejo (pintar transformação), Ação (CTA claro e direto).',

    'copy-pas': 'Fórmula PAS: Problem (problema do cliente), Agitate (amplificar dor), Solve (apresentar solução). Mais eficaz para prospects conscientes do problema.',

    // MANIFESTOS E FILOSOFIA
    'manifesto-siah': 'Manifesto SIA&H (Simbiose): Marketing não é sobre enganar, é sobre servir. Empresas existem para resolver problemas reais. Lucro é consequência de valor entregue, não objetivo único. Autenticidade > Artifício.',

    // ELEMENTOS PRÁTICOS
    'ed-elemento-disruptivo': 'Elemento Disruptivo (ED): Sua vantagem competitiva única e defensável. Não é USP genérica. Pergunta: "Por que ninguém mais faz isso?" Se resposta for "porque não querem", não é ED. Se for "porque não podem", é ED.',

    'posicionamento-declaracao': 'Declaração de Posicionamento: Para [público-alvo] que [problema/necessidade], [produto] é [categoria] que [benefício único]. Diferente de [concorrentes], nós [diferencial].'
};

/**
 * Busca RAG simples - keyword matching
 * @param {string} query - Query de busca
 * @param {number} nResults - Número de resultados (default: 3)
 * @returns {Promise<Array<string>>} Documentos relevantes
 */
export async function queryDunnerRAG(query, nResults = 3) {
    try {
        console.log(`🔍 Dunner RAG (Simple): Buscando "${query.substring(0, 50)}..." (top ${nResults})`);

        const queryLower = query.toLowerCase();
        const scored = [];

        // Score cada chunk baseado em keywords
        for (const [key, content] of Object.entries(dunnerKnowledge)) {
            let score = 0;

            // Busca por palavras da query no conteúdo
            const queryWords = queryLower.split(/\s+/).filter(w => w.length > 3);
            for (const word of queryWords) {
                if (content.toLowerCase().includes(word)) {
                    score += 2;
                }
                if (key.toLowerCase().includes(word)) {
                    score += 5; // Key match vale mais
                }
            }

            if (score > 0) {
                scored.push({ key, content, score });
            }
        }

        // Ordena por score e pega top N
        scored.sort((a, b) => b.score - a.score);
        const results = scored.slice(0, nResults).map(r => r.content);

        console.log(`✅ Dunner RAG: ${results.length} documentos encontrados`);
        return results;

    } catch (error) {
        console.error('❌ Erro na busca Dunner RAG:', error.message);
        return [];
    }
}

/**
 * Verifica disponibilidade do RAG
 */
export function checkDunnerRAG() {
    const chunkCount = Object.keys(dunnerKnowledge).length;
    console.log(`✅ Dunner RAG disponível (${chunkCount} chunks em memória)`);
    return true;
}

export default { queryDunnerRAG, checkDunnerRAG };
