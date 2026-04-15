export interface CanonicalTaskMappingPayload {
  historia_negocio: string;
  dor_original_validada: string;
  sonho_grande: string;
  falha_mercado: string;
  filtro_ouro: string;
  barreiras: string;
  sinais_compra: string;
  ed_promessa: string;
  elemento_disruptivo: string;
  kpi_sucesso: string;
  objecao_principal: string;
  objetivo_campanha: string;
  orcamento_diario: string;
  logo_status: string;
  nome_empresa: string;
  display_name: string;
  clientId?: string;
}

function pickFirst(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

function collapseWhitespace(value: unknown) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function trimAtWordBoundary(value: string, maxLength = 80) {
  const normalized = collapseWhitespace(value);
  if (normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function pruneCompanyCandidate(value: string) {
  const compact = collapseWhitespace(value)
    .replace(/^["'`“”]+|["'`“”]+$/g, '')
    .replace(/^[\s,.;:()\-]+|[\s,.;:()\-]+$/g, '')
    .replace(/^(?:nossa|nosso|minha|meu)\s+(?:empresa|marca|clinica|clínica|escritorio|escritório|negocio|negócio)\s+(?:se chama|chama-se|e|é)?\s*/i, '')
    .replace(/^(?:a|o|uma|um)\s+(?:empresa|marca|clinica|clínica|escritorio|escritório|negocio|negócio)\s+(?:se chama|chama-se|e|é)?\s*/i, '');

  const words = compact.split(/\s+/).filter(Boolean);
  const reduced = words.length > 8 ? words.slice(0, 8).join(' ') : compact;
  return trimAtWordBoundary(reduced, 80);
}

function extractCompanyNameFromHistory(history: string) {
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

export function extractCompanyNameFromTaskMapping(raw: Record<string, unknown> = {}) {
  const explicit = pickFirst(raw.nome_empresa, raw.nomeEmpresa, raw.company_name, raw.companyName);
  if (explicit) return explicit;

  const history = pickFirst(
    raw.historia_negocio,
    raw.historia_do_negocio,
    raw.historiaNegocio,
    raw.historiaDoNegocio
  );
  if (!history) return 'Campanha sem nome';

  return extractCompanyNameFromHistory(history) || 'Campanha sem nome';
}

export function buildTaskMappingDisplayName(raw: Record<string, unknown> = {}, date = new Date()) {
  const explicit = pickFirst(raw.display_name, raw.displayName);
  if (explicit) return explicit;

  const objetivo = pickFirst(raw.objetivo_campanha, raw.objetivoCampanha) || 'Campanha';
  const prettyDate = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit'
  });
  return `${objetivo} · ${prettyDate}`;
}

export function normalizeTaskMappingPayload(raw: Record<string, unknown> = {}): CanonicalTaskMappingPayload {
  return {
    historia_negocio: pickFirst(raw.historia_negocio, raw.historia_do_negocio, raw.historiaNegocio, raw.historiaDoNegocio),
    dor_original_validada: pickFirst(raw.dor_original_validada, raw.dorOriginalValidada),
    sonho_grande: pickFirst(raw.sonho_grande, raw.sonhoGrande),
    falha_mercado: pickFirst(raw.falha_mercado, raw.falha_do_mercado, raw.falhaMercado, raw.falhaDoMercado),
    filtro_ouro: pickFirst(raw.filtro_ouro, raw.filtro_de_ouro, raw.filtroOuro, raw.filtroDeOuro),
    barreiras: pickFirst(raw.barreiras),
    sinais_compra: pickFirst(raw.sinais_compra, raw.sinais_de_compra, raw.sinaisCompra, raw.sinaisDeCompra),
    ed_promessa: pickFirst(raw.ed_promessa, raw.ED_promessa, raw.edPromessa),
    elemento_disruptivo: pickFirst(raw.elemento_disruptivo, raw.ED_elemento_disruptivo, raw.ed_mecanismo, raw.edMecanismo),
    kpi_sucesso: pickFirst(raw.kpi_sucesso, raw.kpi_de_sucesso, raw.kpiSucesso, raw.kpiDeSucesso),
    objecao_principal: pickFirst(raw.objecao_principal, raw.objecaoPrincipal),
    objetivo_campanha: pickFirst(raw.objetivo_campanha, raw.objetivoCampanha),
    orcamento_diario: pickFirst(raw.orcamento_diario, raw.orcamentoDiario),
    logo_status: pickFirst(raw.logo_status, raw.possui_logomarca, raw.logoStatus, raw.possuiLogomarca),
    nome_empresa: pickFirst(raw.nome_empresa, raw.nomeEmpresa, extractCompanyNameFromTaskMapping(raw)),
    display_name: buildTaskMappingDisplayName(raw),
    ...(pickFirst(raw.clientId, raw.client_id) ? { clientId: pickFirst(raw.clientId, raw.client_id) } : {})
  };
}
