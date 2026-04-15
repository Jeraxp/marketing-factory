// SimpleRAG para Taskelangelo - Base de Design, Arte e Fotografia

const designKnowledge = {
    // GRID SYSTEMS (Josef Müller-Brockmann)
    'grid-systems': 'Grid Systems: Sistema de 8px para ritmo e ordem. Grids criam hierarquia visual, consistência e harmonia. Múltiplos de 8 facilitam responsividade.',

    // PSICOLOGIA DAS CORES (Eva Heller)
    'psicologia-cores': 'Psicologia das Cores: Azul = confiança, tecnologia. Vermelho = urgência, ação. Verde = crescimento, aprovação. Dourado = premium, exclusividade. Ciano = inovação, energia.',

    // TIPOGRAFIA (Ellen Lupton)
    'tipografia': 'Tipografia: Hierarquia clara com Bold (700) para títulos, SemiBold (600) para subtítulos, Regular (400) para corpo. Escolha a família tipográfica adequada ao arquétipo e nicho do cliente — varie entre opções como Playfair Display, DM Sans, Lora, Sora, Poppins, Source Serif Pro, etc. Contraste mínimo 4.5:1 para acessibilidade.',

    // DESIGN THINKING
    'design-thinking': 'Design Thinking: Empatia com usuário, definição do problema, ideação, prototipagem, teste. Iteração constante baseada em feedback.',

    // DON NORMAN (Design of Everyday Things)
    'usabilidade': 'Princípios de Usabilidade (Don Norman): Affordance (o que é clicável parece clicável), Feedback (ação gera resposta), Consistência (padrões mantidos), Visibilidade (opções claras).',

    // STEVE KRUG (Don\'t Make Me Think)
    'simplicidade': 'Simplicidade (Steve Krug): Não faça o usuário pensar. Hierarquia visual óbvia. Menos é mais. Remova elementos desnecessários.',

    // COMPOSIÇÃO VISUAL
    'composicao': 'Composição Visual: Regra dos terços, espaço negativo generoso, contraste para hierarquia, alinhamento para ordem, proximidade para agrupamento.',

    // FOTOGRAFIA (Michael Freeman)
    'fotografia': 'Fotografia: Luz natural para autenticidade, composição limpa, foco no sujeito, profundidade de campo para contexto, cores consistentes com paleta da marca.',

    // BRAND IDENTITY
    'identidade-marca': 'Identidade de Marca: Consistência em todos os pontos de contato, paleta limitada (3-5 cores), tipografia coerente, elementos visuais únicos, aplicação sistemática.',

    // DARK MODE
    'dark-mode': 'Dark Mode: fundos escuros, texto claro de alto contraste, acentos vibrantes coerentes com a paleta da marca em questão. Reduz fadiga visual e cria estética premium — porém só deve ser usado se o nicho/arquétipo do cliente pedir; clínicas, beleza, infância, agro e luxo clássico geralmente preferem light mode.',

    // HOOKED (Nir Eyal)
    'engagement': 'Engagement (Hooked): Gatilho → Ação → Recompensa → Investimento. Criar hábitos através de loops de feedback positivo.',

    // GESTALT
    'gestalt': 'Princípios Gestalt: Proximidade (elementos próximos = relacionados), Similaridade (elementos similares = grupo), Continuidade (olho segue linhas), Fechamento (cérebro completa formas).',

    // ACESSIBILIDADE
    'acessibilidade': 'Acessibilidade: Contraste mínimo 4.5:1, tamanho mínimo 14px, áreas clicáveis 44x44px, alt text em imagens, navegação por teclado.',

    // PRINCÍPIOS GERAIS DE INTERFACE
    'componentes-modulares': 'Componentes modulares: hierarquia clara, espaçamento consistente, reutilização de padrões, foco no propósito de cada bloco. Aplicável a qualquer estética visual.'
};

export async function queryDesignRAG(query, nResults = 3) {
    const queryLower = query.toLowerCase();
    const results = [];

    // Busca por palavras-chave
    for (const [key, value] of Object.entries(designKnowledge)) {
        if (queryLower.includes(key.replace(/-/g, ' ')) ||
            value.toLowerCase().includes(queryLower.split(' ')[0]) ||
            queryLower.includes(key.split('-')[0])) {
            results.push(value);
        }
    }

    // Se não encontrou nada específico, retorna contexto geral
    if (results.length === 0) {
        results.push(
            designKnowledge['grid-systems'],
            designKnowledge['psicologia-cores'],
            designKnowledge['tipografia'],
            designKnowledge['identidade-marca']
        );
    }

    return results.slice(0, nResults);
}

export default { queryDesignRAG };
