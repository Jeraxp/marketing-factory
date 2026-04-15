/**
 * Typebot Service (self-host)
 *
 * - Clona um Typebot modelo (template) via API
 * - Aplica patches de texto (schema fixo, copy variável)
 * - Publica e retorna URLs para embed/teste e editor
 */

const DEFAULT_BASE_URL = 'https://typebot.taskdun.com.br';
const DEFAULT_VIEWER_BASE_URL = 'https://bot.taskdun.com.br';

function getEnv(name, fallback = '') {
  const v = process.env[name];
  return (v === undefined || v === null || String(v).trim() === '') ? fallback : String(v);
}

function getTypebotToken() {
  return (
    getEnv('TYPEBOT_API_TOKEN') ||
    getEnv('TYPEBOT_TOKEN') ||
    getEnv('TYPEBOT_BEARER_TOKEN')
  );
}

function getTypebotWorkspaceId(explicitWorkspaceId = '') {
  return (
    String(explicitWorkspaceId || '').trim() ||
    getEnv('TYPEBOT_WORKSPACE_ID') ||
    getEnv('TYPEBOT_WORKSPACE')
  );
}

function getTypebotTemplateId(explicitTemplateId = '') {
  return (
    String(explicitTemplateId || '').trim() ||
    getEnv('TYPEBOT_TEMPLATE_ID') ||
    getEnv('TYPEBOT_TEMPLATE_PUBLIC_ID') ||
    getEnv('TYPEBOT_TEMPLATE_SLUG')
  );
}

function joinUrl(base, path) {
  const b = String(base || '').replace(/\/+$/, '');
  const p = String(path || '').replace(/^\/+/, '');
  return `${b}/${p}`;
}

async function requestJson(method, url, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await resp.text().catch(() => '');
  if (!resp.ok) {
    const msg = text || `HTTP ${resp.status}`;
    throw new Error(`Typebot API error: ${method} ${url} -> ${msg}`);
  }
  return text ? JSON.parse(text) : {};
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugifyPublicId(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function deepMerge(target, source) {
  if (!isPlainObject(target) || !isPlainObject(source)) return source;
  const out = { ...target };
  for (const [k, v] of Object.entries(source)) {
    if (isPlainObject(v) && isPlainObject(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function setRichTextContent(block, text) {
  if (!block || !block.content) return;
  if (!block.content.richText || !Array.isArray(block.content.richText)) {
    block.content.richText = [];
  }

  // Mantém o shape mínimo que o Typebot exporta.
  block.content.richText = [
    {
      id: block.content.richText?.[0]?.id || 'p0',
      type: 'p',
      children: [{ text: String(text || '') }]
    }
  ];
}

function replaceWebhookPlaceholders(typebot, webhook = {}) {
  const replacements = {
    TASKDUN_LEADS_WEBHOOK_URL: webhook.url || '',
    TASKDUN_LEADS_WEBHOOK_TOKEN: webhook.token || '',
    TASKDUN_LEADS_CAMPAIGN: webhook.campaign || '',
    TASKDUN_LEADS_VARIANT: webhook.variant || '',
    TASKDUN_OWNER_USER_ID: webhook.ownerUserId || '',
    TASKDUN_OWNER_COMPANY_NAME: webhook.ownerCompanyName || ''
  };

  const raw = JSON.stringify(typebot);
  const replaced = Object.entries(replacements).reduce((acc, [key, value]) => {
    return acc.split(`{{${key}}}`).join(String(value || ''));
  }, raw);

  return JSON.parse(replaced);
}

function mergeHeaders(existingHeaders, incomingHeaders) {
  const incoming = isPlainObject(incomingHeaders) ? incomingHeaders : {};

  if (Array.isArray(existingHeaders)) {
    const byKey = new Map();
    for (const item of existingHeaders) {
      const key = String(item?.key || '').trim();
      if (!key) continue;
      byKey.set(key.toLowerCase(), { ...item, key });
    }
    for (const [key, value] of Object.entries(incoming)) {
      byKey.set(key.toLowerCase(), { key, value: String(value) });
    }
    return Array.from(byKey.values());
  }

  if (isPlainObject(existingHeaders)) {
    return { ...existingHeaders, ...incoming };
  }

  return incoming;
}

function mergeBody(existingBody, incomingBody) {
  if (!incomingBody || !isPlainObject(incomingBody)) return existingBody;

  if (isPlainObject(existingBody)) {
    return { ...existingBody, ...incomingBody };
  }

  if (typeof existingBody === 'string' && existingBody.trim()) {
    try {
      const parsed = JSON.parse(existingBody);
      if (isPlainObject(parsed)) {
        return JSON.stringify({ ...parsed, ...incomingBody });
      }
    } catch {
      // noop - cai para serialização direta abaixo
    }
    return JSON.stringify(incomingBody);
  }

  return incomingBody;
}

function applyWebhookPatchToTemplate(typebot, webhook = {}) {
  const groups = Array.isArray(typebot?.groups) ? typebot.groups : [];
  if (!groups.length) return 0;

  let patchedBlocks = 0;

  for (const group of groups) {
    const blocks = Array.isArray(group?.blocks) ? group.blocks : [];
    for (const block of blocks) {
      const typeLower = String(block?.type || '').toLowerCase();
      const options = isPlainObject(block?.options) ? block.options : null;
      if (!options) continue;

      const isWebhookLike = typeLower.includes('webhook') || typeLower.includes('http');
      if (!isWebhookLike) continue;

      const optionsSnapshot = JSON.stringify(options);
      const hasWebhookMarker =
        optionsSnapshot.includes('TASKDUN_LEADS_WEBHOOK') ||
        optionsSnapshot.includes('taskdun.com.br/api/leads/typebot/webhook');

      const hasHttpShape =
        ('url' in options) ||
        ('webhookUrl' in options) ||
        ('endpoint' in options) ||
        ('method' in options) ||
        ('headers' in options) ||
        ('body' in options) ||
        ('payload' in options);

      if (!hasWebhookMarker && !hasHttpShape) continue;

      if (webhook.url) {
        if ('url' in options || !('webhookUrl' in options || 'endpoint' in options)) {
          options.url = webhook.url;
        }
        if ('webhookUrl' in options) options.webhookUrl = webhook.url;
        if ('endpoint' in options) options.endpoint = webhook.url;
      }

      options.method = String(webhook.method || options.method || 'POST').toUpperCase();
      options.headers = mergeHeaders(options.headers, webhook.headers || {});

      if ('body' in options) {
        options.body = mergeBody(options.body, webhook.body || {});
      } else if ('payload' in options) {
        options.payload = mergeBody(options.payload, webhook.body || {});
      } else if (webhook.body && Object.keys(webhook.body).length > 0) {
        options.body = webhook.body;
      }

      patchedBlocks += 1;
    }
  }

  return patchedBlocks;
}

function patchTemplateTypebot(typebot, patches = {}) {
  let t = deepClone(typebot);

  // Overrides genéricos (para tema/layout/settings/etc.)
  // - patches.typebotOverrides: objeto parcial para merge profundo no root do typebot
  // - TYPEBOT_DEFAULT_OVERRIDES_JSON: merge aplicado sempre (por env), útil para padronizar tema
  try {
    const envOverridesRaw = process.env.TYPEBOT_DEFAULT_OVERRIDES_JSON;
    if (envOverridesRaw) {
      const parsed = JSON.parse(String(envOverridesRaw));
      if (isPlainObject(parsed)) {
        Object.assign(t, deepMerge(t, parsed));
      }
    }
  } catch (e) {
    console.warn(`[Typebot] TYPEBOT_DEFAULT_OVERRIDES_JSON inválido: ${e?.message || e}`);
  }
  if (patches.typebotOverrides && isPlainObject(patches.typebotOverrides)) {
    Object.assign(t, deepMerge(t, patches.typebotOverrides));
  }

  const groups = Array.isArray(t.groups) ? t.groups : [];
  const byTitle = new Map(groups.map(g => [String(g.title || '').toLowerCase(), g]));

  const normalizeTitle = (value) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const findGroupByAliases = (...aliases) => {
    const normalizedAliases = aliases
      .flat()
      .map(alias => normalizeTitle(alias))
      .filter(Boolean);
    if (!normalizedAliases.length) return null;

    for (const group of groups) {
      const groupTitle = normalizeTitle(group?.title);
      if (!groupTitle) continue;
      if (normalizedAliases.includes(groupTitle)) return group;
      if (normalizedAliases.some(alias => groupTitle.includes(alias) || alias.includes(groupTitle))) {
        return group;
      }
    }
    return null;
  };

  // Helper: atualiza o PRIMEIRO bloco de texto dentro do group
  const setGroupFirstText = (groupAliases, text) => {
    const g = findGroupByAliases(groupAliases);
    if (!g || !Array.isArray(g.blocks)) return;
    const blk = g.blocks.find(b => b.type === 'text' && b.content);
    if (!blk) return;
    setRichTextContent(blk, text);
  };

  const setGroupInputPlaceholder = (groupAliases, placeholder) => {
    const g = findGroupByAliases(groupAliases);
    if (!g || !Array.isArray(g.blocks)) return;
    const input = g.blocks.find(b => String(b.type || '').includes('input') && b.options?.labels);
    if (!input) return;
    input.options.labels.placeholder = String(placeholder || input.options.labels.placeholder || '');
  };

  // Copy principal (mantém seu schema atual do template)
  if (patches.nomeIntro) setGroupFirstText(['Nome'], patches.nomeIntro);
  if (patches.situacaoPergunta) setGroupFirstText(['Situação', 'Situacao', 'Pergunta Situação', 'Pergunta Situacao'], patches.situacaoPergunta);
  if (patches.whatsappPergunta) setGroupFirstText(['Whatsapp', 'WhatsApp'], patches.whatsappPergunta);
  if (patches.problemaPergunta) {
    // Grupo "Problema" possui 2 blocos text; atualizamos o último (a pergunta)
    const g = findGroupByAliases('Problema');
    if (g?.blocks?.length) {
      const textBlocks = g.blocks.filter(b => b.type === 'text' && b.content);
      const target = textBlocks[textBlocks.length - 1] || textBlocks[0];
      if (target) setRichTextContent(target, patches.problemaPergunta);
    }
  }
  if (patches.implicacaoPergunta) {
    const g = findGroupByAliases('Implicação', 'Implicacao');
    if (g?.blocks?.length) {
      const textBlocks = g.blocks.filter(b => b.type === 'text' && b.content);
      const target = textBlocks[textBlocks.length - 1] || textBlocks[0];
      if (target) setRichTextContent(target, patches.implicacaoPergunta);
    }
  }
  if (patches.necessidadePergunta) setGroupFirstText(['Necessidade'], patches.necessidadePergunta);

  if (patches.emailPergunta) {
    const g = findGroupByAliases('Email e Finalização', 'Email e Finalizacao', 'Email', 'Finalização', 'Finalizacao');
    if (g?.blocks?.length) {
      const textBlocks = g.blocks.filter(b => b.type === 'text' && b.content);
      if (textBlocks[0]) setRichTextContent(textBlocks[0], patches.emailPergunta);
    }
  }

  if (patches.finalizacao1 || patches.finalizacao2 || patches.finalizacao3) {
    const g = findGroupByAliases('Email e Finalização', 'Email e Finalizacao', 'Finalização', 'Finalizacao');
    if (g?.blocks?.length) {
      const textBlocks = g.blocks.filter(b => b.type === 'text' && b.content);
      if (patches.finalizacao1 && textBlocks[0]) setRichTextContent(textBlocks[0], patches.finalizacao1);
      if (patches.finalizacao2 && textBlocks[1]) setRichTextContent(textBlocks[1], patches.finalizacao2);
      if (patches.finalizacao3 && textBlocks[2]) setRichTextContent(textBlocks[2], patches.finalizacao3);
    }
  }

  // Redirect final (Instagram, etc)
  if (patches.redirectUrl || patches.redirectUrlInstagram) {
    const finalRedirect = patches.redirectUrlInstagram || patches.redirectUrl;
    let redirect = null;
    for (const group of groups) {
      if (!Array.isArray(group?.blocks)) continue;
      redirect = group.blocks.find(b => String(b.type || '').toLowerCase() === 'redirect');
      if (redirect) break;
    }
    if (!redirect) {
      const g = findGroupByAliases('instagram');
      redirect = g?.blocks?.find(b => String(b.type || '').toLowerCase() === 'redirect');
    }
    if (redirect?.options) redirect.options.url = String(finalRedirect);
  }

  // Opcional: placeholders (não obrigatório)
  if (patches.placeholders?.nome) setGroupInputPlaceholder(['Nome'], patches.placeholders.nome);

  // Renomear bot
  if (patches.name) t.name = String(patches.name);

  if (patches.webhook && isPlainObject(patches.webhook)) {
    t = replaceWebhookPlaceholders(t, patches.webhook);
    const patchedBlocks = applyWebhookPatchToTemplate(t, patches.webhook);
    const enforceWebhookBlock = String(process.env.TYPEBOT_ENFORCE_LEADS_WEBHOOK_BLOCK || 'false').toLowerCase() === 'true';

    if (patchedBlocks === 0) {
      const templateName = String(t?.name || 'template-sem-nome');
      const webhookUrl = String(patches?.webhook?.url || '').trim();
      if (enforceWebhookBlock) {
        const err = new Error(
          `[Typebot] Template "${templateName}" não possui bloco HTTP/Webhook para captura de leads. ` +
          `Inclua um bloco HTTP/Webhook com placeholders {{TASKDUN_*}} apontando para ${webhookUrl || 'o endpoint de leads'}.`
        );
        err.code = 'TYPEBOT_WEBHOOK_PATCH_MISSING';
        err.details = {
          templateName,
          webhookUrl: webhookUrl || null
        };
        throw err;
      } else {
        console.warn(
          `[Typebot] ⚠️ Template "${templateName}" sem bloco HTTP/Webhook. ` +
          'Orquestração continuará normalmente (captura de leads via webhook desabilitada para este bot).'
        );
      }
    } else {
      console.log(`[Typebot] ✅ Webhook de leads aplicado em ${patchedBlocks} bloco(s) do template.`);
    }
  }

  return t;
}

export async function getTypebot(typebotId) {
  const baseUrl = getEnv('TYPEBOT_BASE_URL', DEFAULT_BASE_URL);
  const token = getTypebotToken();
  if (!token) throw new Error('TYPEBOT_API_TOKEN não configurado');
  return requestJson('GET', joinUrl(baseUrl, `/api/v1/typebots/${typebotId}`), { token });
}

export async function importTypebot({ workspaceId, typebot }) {
  const baseUrl = getEnv('TYPEBOT_BASE_URL', DEFAULT_BASE_URL);
  const token = getTypebotToken();
  if (!token) throw new Error('TYPEBOT_API_TOKEN não configurado');
  return requestJson('POST', joinUrl(baseUrl, `/api/v1/typebots/import`), {
    token,
    body: { workspaceId, typebot }
  });
}

export async function updateTypebot(typebotId, updates) {
  const baseUrl = getEnv('TYPEBOT_BASE_URL', DEFAULT_BASE_URL);
  const token = getTypebotToken();
  if (!token) throw new Error('TYPEBOT_API_TOKEN não configurado');
  // API Typebot exige envelope: { typebot: { ...campos } }
  return requestJson('PATCH', joinUrl(baseUrl, `/api/v1/typebots/${typebotId}`), { token, body: { typebot: updates } });
}

export async function publishTypebot(typebotId) {
  const baseUrl = getEnv('TYPEBOT_BASE_URL', DEFAULT_BASE_URL);
  const token = getTypebotToken();
  if (!token) throw new Error('TYPEBOT_API_TOKEN não configurado');
  return requestJson('POST', joinUrl(baseUrl, `/api/v1/typebots/${typebotId}/publish`), { token });
}

export async function getPublishedTypebot(typebotId) {
  const baseUrl = getEnv('TYPEBOT_BASE_URL', DEFAULT_BASE_URL);
  const token = getTypebotToken();
  if (!token) throw new Error('TYPEBOT_API_TOKEN não configurado');
  return requestJson('GET', joinUrl(baseUrl, `/api/v1/typebots/${typebotId}/publishedTypebot`), { token });
}

export async function createFromTemplate({ templateId, workspaceId, patches }) {
  const viewerBase = getEnv('TYPEBOT_VIEWER_BASE_URL', DEFAULT_VIEWER_BASE_URL);
  const baseUrl = getEnv('TYPEBOT_BASE_URL', DEFAULT_BASE_URL);

  const wsId = getTypebotWorkspaceId(workspaceId);
  const tplId = getTypebotTemplateId(templateId);
  if (!wsId) throw new Error('TYPEBOT_WORKSPACE_ID não configurado');
  if (!tplId) throw new Error('TYPEBOT_TEMPLATE_ID não configurado');

  // STEP 1: Buscar template
  console.log(`   [Typebot:Step1] Buscando template: ${tplId}...`);
  let tplResp = null;
  try {
    tplResp = await getTypebot(tplId);
  } catch (error) {
    const errMsg = String(error?.message || error || '');
    const looksNotFound =
      errMsg.includes(' 404') ||
      errMsg.toLowerCase().includes('not found') ||
      errMsg.toLowerCase().includes('template');
    if (looksNotFound) {
      throw new Error(
        `Template Typebot "${tplId}" não encontrado via API. ` +
        `Confirme TYPEBOT_TEMPLATE_ID com o ID interno do bot (ex.: cml...), não publicId/slug. ` +
        `Detalhe: ${errMsg}`
      );
    }
    throw error;
  }
  const template = tplResp?.typebot;
  if (!template?.version || !template?.groups) {
    throw new Error(`Template Typebot inválido (sem version/groups). Keys recebidas: ${Object.keys(tplResp?.typebot || {}).join(', ')}`);
  }
  console.log(`   [Typebot:Step1] ✅ Template carregado: "${template.name}" (${template.groups.length} groups, version: ${template.version})`);

  // STEP 2: Patch do template
  const patched = patchTemplateTypebot(template, patches);
  console.log(`   [Typebot:Step2] ✅ Template patcheado: "${patched.name}"`);

  // STEP 3: Import (cria um novo bot no workspace)
  console.log(`   [Typebot:Step3] Importando bot no workspace ${wsId}...`);
  const imported = await importTypebot({ workspaceId: wsId, typebot: patched });
  const newBot = imported?.typebot;
  const newId = newBot?.id;
  if (!newId) {
    throw new Error(`Typebot import não retornou id. Response keys: ${Object.keys(imported || {}).join(', ')}`);
  }
  console.log(`   [Typebot:Step3] ✅ Bot importado: id=${newId}`);

  // STEP 4: Definir publicId via PATCH (OBRIGATÓRIO antes de publicar)
  const desiredPublicId = slugifyPublicId(patched?.name || newBot?.name || `taskbot-${newId}`);
  console.log(`   [Typebot:Step4] Definindo publicId: "${desiredPublicId}"...`);
  try {
    await updateTypebot(newId, { publicId: desiredPublicId });
    console.log(`   [Typebot:Step4] ✅ publicId definido com sucesso`);
  } catch (patchError) {
    // Se falhar por conflito (publicId já existe), adicionar sufixo único
    const errMsg = patchError?.message || '';
    console.warn(`   [Typebot:Step4] ⚠️ Falha ao definir publicId: ${errMsg}`);
    const fallbackPublicId = `${desiredPublicId}-${Date.now().toString(36)}`;
    console.log(`   [Typebot:Step4] Tentando fallback: "${fallbackPublicId}"...`);
    try {
      await updateTypebot(newId, { publicId: fallbackPublicId });
      console.log(`   [Typebot:Step4] ✅ publicId fallback definido`);
    } catch (fallbackError) {
      console.error(`   [Typebot:Step4] ❌ Falha total ao definir publicId: ${fallbackError?.message || fallbackError}`);
      throw new Error(`Não foi possível definir publicId no Typebot: ${fallbackError?.message || fallbackError}`);
    }
  }

  // STEP 5: Publicar
  console.log(`   [Typebot:Step5] Publicando bot ${newId}...`);
  try {
    await publishTypebot(newId);
    console.log(`   [Typebot:Step5] ✅ Chamada de publish retornou OK`);
  } catch (pubError) {
    console.error(`   [Typebot:Step5] ❌ Publish falhou: ${pubError?.message || pubError}`);
    throw pubError;
  }

  // STEP 6: Verificar publicação
  console.log(`   [Typebot:Step6] Verificando publicação (até 8 tentativas)...`);
  let publishedOk = false;
  for (let i = 0; i < 8; i++) {
    try {
      await getPublishedTypebot(newId);
      publishedOk = true;
      console.log(`   [Typebot:Step6] ✅ Publicação confirmada na tentativa ${i + 1}`);
      break;
    } catch (e) {
      console.log(`   [Typebot:Step6] Tentativa ${i + 1}/8 - aguardando... (${e?.message || ''})`);
      await sleep(350);
    }
  }
  if (!publishedOk) {
    throw new Error('Typebot não confirmou publicação após 8 tentativas (publishedTypebot indisponível)');
  }

  // STEP 7: Capturar publicId confirmado
  const after = await getTypebot(newId);
  const confirmedPublicId = after?.typebot?.publicId || after?.typebot?.public_id || null;
  const publicId = confirmedPublicId || desiredPublicId;

  const editorUrl = joinUrl(baseUrl, `/pt/typebots/${newId}`);
  const viewerUrl = publicId ? joinUrl(viewerBase, `/${publicId}`) : null;

  console.log(`   [Typebot:Step7] ✅ Bot finalizado:`);
  console.log(`     ID: ${newId}`);
  console.log(`     publicId (confirmado): ${confirmedPublicId || 'null (usando desejado)'}`);
  console.log(`     publicId (final): ${publicId}`);
  console.log(`     viewerUrl: ${viewerUrl}`);
  console.log(`     editorUrl: ${editorUrl}`);

  return {
    typebotId: newId,
    publicId,
    editorUrl,
    viewerUrl
  };
}

export default {
  getTypebot,
  importTypebot,
  updateTypebot,
  publishTypebot,
  getPublishedTypebot,
  createFromTemplate
};
