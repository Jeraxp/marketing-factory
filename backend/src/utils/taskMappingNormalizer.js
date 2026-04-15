function firstNonEmpty(...values) {
    for (const value of values) {
        if (typeof value === 'string' && value.trim()) return value.trim();
        if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    }
    return '';
}

function collapseWhitespace(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

function trimAtWordBoundary(value, maxLength = 80) {
    const normalized = collapseWhitespace(value);
    if (normalized.length <= maxLength) return normalized;
    const sliced = normalized.slice(0, maxLength);
    const lastSpace = sliced.lastIndexOf(' ');
    return (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function pruneCompanyCandidate(value) {
    const compact = collapseWhitespace(value)
        .replace(/^["'`“”]+|["'`“”]+$/g, '')
        .replace(/^[\s,.;:()\-]+|[\s,.;:()\-]+$/g, '')
        .replace(/^(?:nossa|nosso|minha|meu)\s+(?:empresa|marca|clinica|clínica|escritorio|escritório|negocio|negócio)\s+(?:se chama|chama-se|e|é)?\s*/i, '')
        .replace(/^(?:a|o|uma|um)\s+(?:empresa|marca|clinica|clínica|escritorio|escritório|negocio|negócio)\s+(?:se chama|chama-se|e|é)?\s*/i, '');

    const words = compact.split(/\s+/).filter(Boolean);
    const reduced = words.length > 8 ? words.slice(0, 8).join(' ') : compact;
    return trimAtWordBoundary(reduced, 80);
}

function extractCompanyNameFromHistory(history) {
    const normalizedHistory = collapseWhitespace(history);
    if (!normalizedHistory) return '';

    const explicitPatterns = [
        /(?:nome da (?:marca|empresa|clinica|clínica|escritorio|escritório)|(?:marca|empresa|negocio|negócio|clinica|clínica|escritorio|escritório)\s*(?:se chama|chama-se|e|é))\s+["“]?([^"”.,;:!?]{2,80})/i,
        /^(.*?)\s+(?:foi fundada|foi fundado|foi criado|foi criada|nasceu|surgiu|começou|iniciou|abriu|atua|atuam|trabalha|trabalhavam|é|eh|existe|tem)\b/i
    ];

    for (const pattern of explicitPatterns) {
        const match = normalizedHistory.match(pattern);
        const candidate = pruneCompanyCandidate(match?.[1] || '');
        if (candidate) return candidate;
    }

    const firstClause = pruneCompanyCandidate(normalizedHistory.split(/[\n.!?;]/)[0] || '');
    if (firstClause) return firstClause;

    return '';
}

export function extractCompanyNameFromTaskMapping(raw = {}) {
    const explicitName = firstNonEmpty(
        raw.nome_empresa,
        raw.nomeEmpresa,
        raw.company_name,
        raw.companyName,
        raw.nome_marca,
        raw.nomeMarca
    );
    if (explicitName) return explicitName;

    const history = firstNonEmpty(
        raw.historia_negocio,
        raw.historia_do_negocio,
        raw.historiaNegocio,
        raw.historiaDoNegocio
    );
    if (!history) return 'Campanha sem nome';

    return extractCompanyNameFromHistory(history) || 'Campanha sem nome';
}

export function buildTaskMappingDisplayName(raw = {}, date = new Date()) {
    const objetivo = firstNonEmpty(
        raw.display_name,
        raw.displayName,
        raw.objetivo_campanha,
        raw.objetivoCampanha,
        raw.objective
    );

    if (raw.display_name || raw.displayName) {
        return String(raw.display_name || raw.displayName).trim();
    }

    const prettyDate = date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit'
    });

    const safeObjective = objetivo || 'Campanha';
    return `${safeObjective} · ${prettyDate}`;
}

export function normalizeTaskMapping(raw = {}) {
    const normalized = {
        historia_negocio: firstNonEmpty(raw.historia_negocio, raw.historia_do_negocio, raw.historiaNegocio, raw.historiaDoNegocio),
        dor_original_validada: firstNonEmpty(raw.dor_original_validada, raw.dorOriginalValidada),
        sonho_grande: firstNonEmpty(raw.sonho_grande, raw.sonhoGrande),
        falha_mercado: firstNonEmpty(raw.falha_mercado, raw.falha_do_mercado, raw.falhaMercado, raw.falhaDoMercado),
        filtro_ouro: firstNonEmpty(raw.filtro_ouro, raw.filtro_de_ouro, raw.filtroOuro, raw.filtroDeOuro),
        barreiras: firstNonEmpty(raw.barreiras),
        sinais_compra: firstNonEmpty(raw.sinais_compra, raw.sinais_de_compra, raw.sinaisCompra, raw.sinaisDeCompra),
        ed_promessa: firstNonEmpty(raw.ed_promessa, raw.ED_promessa, raw.edPromessa),
        elemento_disruptivo: firstNonEmpty(
            raw.elemento_disruptivo,
            raw.ED_elemento_disruptivo,
            raw.ed_mecanismo,
            raw.edMecanismo,
            raw.elementoDisruptivo
        ),
        kpi_sucesso: firstNonEmpty(raw.kpi_sucesso, raw.kpi_de_sucesso, raw.kpiSucesso, raw.kpiDeSucesso),
        objecao_principal: firstNonEmpty(raw.objecao_principal, raw.objecaoPrincipal, raw.objection, raw.objection_main),
        objetivo_campanha: firstNonEmpty(raw.objetivo_campanha, raw.objetivoCampanha),
        orcamento_diario: firstNonEmpty(raw.orcamento_diario, raw.orcamentoDiario, raw.budget, raw.daily_budget),
        logo_status: firstNonEmpty(raw.logo_status, raw.possui_logomarca, raw.logoStatus, raw.possuiLogomarca),
        segmento: firstNonEmpty(raw.segmento, raw.segment, raw.nicho),
        clientId: firstNonEmpty(raw.clientId, raw.client_id),
        logo_url: firstNonEmpty(raw.logo_url, raw.logoUrl),
        taskbot_mode: firstNonEmpty(
            raw.taskbot_mode,
            raw.taskbotMode,
            raw.task_pages_taskbot_mode,
            raw.taskPagesTaskbotMode
        )
    };

    normalized.nome_empresa = firstNonEmpty(raw.nome_empresa, raw.nomeEmpresa, extractCompanyNameFromTaskMapping(raw));
    normalized.display_name = buildTaskMappingDisplayName(raw);

    return normalized;
}
