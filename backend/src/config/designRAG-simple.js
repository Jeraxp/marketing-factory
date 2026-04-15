/**
 * TASKELANGELO SIMPLE RAG - MVP Edition
 * 
 * Base de design, fotografia e branding (custo $0)
 * Baseada em: Grid Systems (Müller-Brockmann), Don't Make Me Think (Krug),
 * Design of Everyday Things (Norman), Made to Stick (Heath), Hooked (Eyal)
 * 
 * @author TAILA ASI 2.0 SSM
 * @date 2025-12-30
 */

const designKnowledge = {
    // GRID SYSTEMS (Josef Müller-Brockmann)
    'grid-systems': 'Grid Systems: Base de 8px para ritmo vertical e horizontal. Grids criam hierarquia, consistência e harmonia. Múltiplos de 8 facilitam responsividade (8, 16, 24, 32, 48, 64px). Grid de 12 colunas é padrão web.',

    'grid-golden-ratio': 'Proporção Áurea em Design: 1:1.618. Usada em layouts, tamanhos de fonte, espaçamentos. Cria harmonia visual natural que cérebro reconhece como "bela".',

    // DON NORMAN (Design of Everyday Things)
    'norman-affordance': 'Affordance (Norman): Objeto sugere como deve ser usado. Botão parece clicável, slider parece arrastável. Affordance visual reduz fricção cognitiva.',

    'norman-feedback': 'Feedback (Norman): Sistema deve responder a toda ação. Botão muda cor ao clicar, loading spinner ao processar, checkmark ao concluir. Sem feedback, usuário fica perdido.',

    'norman-consistency': 'Consistência (Norman): Padrões visuais e comportamentais devem ser mantidos. Botões primários sempre mesma cor, ícones sempre mesmo estilo. Consistência reduz carga cognitiva.',

    'norman-visibility': 'Visibilidade (Norman): Opções importantes devem estar visíveis, não escondidas. Reduz dependência de memória. "Out of sight, out of mind".',

    // STEVE KRUG (Don\'t Make Me Think)
    'krug-simplicidade': 'Não Faça o Usuário Pensar (Krug): Hierarquia visual deve ser óbvia. Usuário deve entender instantaneamente onde clicar e o que cada elemento faz. Se precisa pensar, design falhou.',

    'krug-convencoes': 'Use Convenções (Krug): Logo no topo esquerda, busca no topo direita, menu horizontal abaixo do header. Quebrar convenções cria fricção. Seja criativo no conteúdo, não na estrutura.',

    // PSICOLOGIA DAS CORES (Eva Heller)
    'cor-azul': 'Azul: Confiança, tecnologia, profissionalismo, estabilidade. Cor mais usada em corporativo e tech. Reduz batimentos cardíacos (efeito calmante). Nunca sai de moda.',

    'cor-vermelho': 'Vermelho: Urgência, ação, energia, paixão. Aumenta batimentos cardíacos. Ideal para CTAs e alertas. Cuidado: pode significar erro/perigo.',

    'cor-verde': 'Verde: Crescimento, aprovação, sustentabilidade, dinheiro. Associado a natureza e saúde. Botão verde = "confirmar/prosseguir".',

    'cor-dourado': 'Dourado/Dourado: Premium, exclusividade, luxo, riqueza. Usado em produtos de alto valor. Combina bem com preto (sofisticação).',

    'cor-ciano': 'Ciano/Turquesa: Inovação, tecnologia, energia criativa. Popular em startups e tech. Menos comum que azul, mais moderno.',

    // TIPOGRAFIA (Ellen Lupton)
    'tipo-hierarquia': 'Hierarquia Tipográfica: Bold 700 para títulos (H1), SemiBold 600 para subtítulos (H2/H3), Regular 400 para corpo. Contraste de peso cria hierarquia clara.',

    'tipo-sans-serif': 'Tipografia para Digital: Escolha a família tipográfica que melhor represente o arquétipo do cliente. Sans-serif (DM Sans, Sora, Poppins, Nunito) para modernidade e acessibilidade. Serif (Playfair Display, Lora, Source Serif Pro, Merriweather) para autoridade e tradição. Display (Bebas Neue, Oswald) para impacto. NUNCA repita a mesma fonte entre projetos diferentes por inércia.',

    'tipo-acessibilidade': 'Acessibilidade Tipográfica: Tamanho mínimo 16px para corpo de texto. Contraste mínimo 4.5:1 entre texto e fundo (WCAG AA). Line-height 1.5x-1.8x para legibilidade.',

    // GESTALT
    'gestalt-proximidade': 'Proximidade (Gestalt): Elementos próximos são percebidos como grupo. Use espaçamento para agrupar informações relacionadas.',

    'gestalt-similaridade': 'Similaridade (Gestalt): Elementos com aparência similar são percebidos como relacionados. Mesma cor, forma ou tamanho = mesmo tipo de conteúdo.',

    'gestalt-continuidade': 'Continuidade (Gestalt): Olho segue linhas e curvas. Use para guiar atenção do usuário pelo layout.',

    'gestalt-fechamento': 'Fechamento (Gestalt): Cérebro completa formas incompletas. Permite logos e ícones minimalistas que ainda são reconhecíveis.',

    // COMPOSIÇÃO VISUAL
    'regra-tercos': 'Regra dos Terços: Divida layout em grid 3x3. Elementos importantes nos pontos de intersecção. Cria composição mais dinâmica que centralizado.',

    'espaco-negativo': 'Espaço Negativo (Whitespace): Não é desperdício, é ferramenta. Dá respiro visual, cria hierarquia, direciona atenção. Mais whitespace = mais premium.',

    'contraste-hierarquia': 'Contraste para Hierarquia: Use tamanho, cor, peso para criar níveis de importância. Elemento mais importante deve ter maior contraste.',

    // FOTOGRAFIA (Michael Freeman)
    'foto-luz-natural': 'Luz Natural: Golden hour (1h após nascer/antes pôr do sol) cria luz suave e dourada. Evite meio-dia (luz dura e sombras feias).',

    'foto-composicao': 'Composição Fotográfica: Leading lines (linhas que guiam olho), framing (usar elementos para enquadrar sujeito), depth (profundidade com foreground/background).',

    'foto-regra-odds': 'Regra dos Ímpares: 3 elementos é mais agradável que 2 ou 4. Cérebro prefere números ímpares (menos simétrico = mais interessante).',

    // HOOKED (Nir Eyal)
    'hooked-loop': 'Hook Loop (Eyal): Gatilho → Ação → Recompensa → Investimento. Produtos viciantes seguem esse ciclo. Ex: Instagram = notificação (gatilho) → abrir app (ação) → ver likes (recompensa) → postar foto (investimento).',

    'hooked-variable-reward': 'Recompensa Variável (Eyal): Imprevisibilidade cria vício. Slot machine funciona porque você não sabe quando ganha. Feed infinito = recompensa variável.',

    // MADE TO STICK (Heath & Heath)
    'sticky-sucesso': 'Ideias que Grudam (SUCCESs): Simple (simples), Unexpected (inesperado), Concrete (concreto), Credible (crível), Emotional (emocional), Stories (histórias). Mensagem memorável atinge 6/6.',

    'sticky-curse-knowledge': 'Maldição do Conhecimento (Heath): Especialista esquece como é não saber. Explique como para iniciante, não para expert.',

    // ESTÉTICA INTERNA DA TASKDUN (NÃO usar para clientes — só referência da marca-mãe)
    // Removido o conteúdo HEX/tipográfico para não contaminar campanhas de clientes via RAG.
    'cockpit-data-viz': 'Visualização de Dados eficaz: gráficos minimalistas, números grandes e claros, cores semânticas para status (verde=ok, amarelo=atenção, vermelho=crítico), atualização em tempo real.'
};

/**
 * Busca RAG simples
 */
export async function queryDesignRAG(query, nResults = 2) {
    try {
        console.log(`🎨 Design RAG (Simple): Buscando "${query.substring(0, 50)}..." (top ${nResults})`);

        const queryLower = query.toLowerCase();
        const scored = [];

        for (const [key, content] of Object.entries(designKnowledge)) {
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

        console.log(`✅ Design RAG: ${results.length} documentos encontrados`);
        return results;

    } catch (error) {
        console.error('❌ Erro na busca Design RAG:', error.message);
        return [];
    }
}

export default { queryDesignRAG };
