/**
 * Storage Service - Persistência de Dados
 * 
 * Sistema provisório mas robusto para salvar:
 * - Clientes
 * - Task Mappings
 * - P.E.N.S.E.
 * - TVID
 * - Imagens
 * - Chatbots
 * 
 * Conformidade LGPD:
 * - Acesso total aos dados
 * - Exportação em JSON/PDF
 * - Exclusão permanente
 */

import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data', 'clients');
const IMAGES_DIR = path.join(process.cwd(), 'data', 'generated-images');
const MAX_TYPEBOT_AVATAR_BYTES = 8 * 1024 * 1024; // 8 MB
const MIME_TO_EXTENSION = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif'
};

// Garantir que diretórios existam
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
}

/**
 * Salvar cliente completo
 */
export function saveClient(clientData) {
    try {
        const clientId = clientData.id || generateId();
        const timestamp = new Date().toISOString();
        const isPersistedShape = !!clientData.client_info;
        const defaultCampaignState = {
            status: 'rascunho',
            approved_at: null,
            launched_at: null,
            updated_at: timestamp
        };

        const clientFile = isPersistedShape
            ? {
                ...clientData,
                id: clientId,
                owner_id: clientData.owner_id || clientData.ownerId || clientData.owner || null,
                owner_company_name: clientData.owner_company_name || clientData.ownerCompanyName || null,
                display_name: clientData.display_name || clientData.displayName || null,
                campaign_state: {
                    ...defaultCampaignState,
                    ...(clientData.campaign_state || {})
                },
                media_plan: {
                    channel: 'meta',
                    ...(clientData.media_plan || {})
                },
                meta_launch: {
                    preview: clientData.meta_launch?.preview || null,
                    result: clientData.meta_launch?.result || null
                },
                meta_analytics: {
                    last_sync_at: clientData.meta_analytics?.last_sync_at || null,
                    ...(clientData.meta_analytics || {})
                },
                metadata: {
                    ...(clientData.metadata || {}),
                    created_at: clientData.metadata?.created_at || timestamp,
                    updated_at: timestamp,
                    version: clientData.metadata?.version || '1.0'
                }
            }
            : {
                id: clientId,
                owner_id: clientData.owner_id || clientData.ownerId || null,
                owner_company_name: clientData.owner_company_name || clientData.ownerCompanyName || null,
                display_name: clientData.display_name || clientData.displayName || null,
                archived_at: clientData.archived_at || null,
                campaign_state: {
                    ...defaultCampaignState,
                    ...(clientData.campaign_state || {})
                },
                media_plan: {
                    channel: 'meta',
                    ...(clientData.media_plan || {})
                },
                meta_launch: {
                    preview: clientData.meta_launch?.preview || null,
                    result: clientData.meta_launch?.result || null
                },
                meta_analytics: {
                    last_sync_at: clientData.meta_analytics?.last_sync_at || null,
                    ...(clientData.meta_analytics || {})
                },
                metadata: {
                    created_at: clientData.metadata?.created_at || timestamp,
                    updated_at: timestamp,
                    version: '1.0'
                },
                client_info: {
                    name: clientData.name,
                    segment: clientData.segment,
                    cpf_cnpj: clientData.cpf_cnpj || null,
                    instagram_url: clientData.instagram_url || clientData.client_info?.instagram_url || null,
                    contact: clientData.contact,
                    monthly_revenue: clientData.monthly_revenue
                },
                task_mapping: clientData.task_mapping || null,
                outputs: {
                    pense: clientData.outputs?.pense || clientData.pense || null,
                    tvid: clientData.outputs?.tvid || clientData.tvid || null,
                    chatbot: clientData.outputs?.chatbot || clientData.chatbot || null,
                    images: clientData.outputs?.images || clientData.images || [],
                    task_pages: clientData.outputs?.task_pages || clientData.task_pages || null
                }
            };

        const filePath = path.join(DATA_DIR, `${clientId}.json`);
        fs.writeFileSync(filePath, JSON.stringify(clientFile, null, 2));

        console.log(`✅ Cliente salvo: ${filePath}`);
        return { success: true, clientId, filePath };

    } catch (error) {
        console.error('❌ Erro ao salvar cliente:', error);
        throw error;
    }
}

/**
 * Carregar cliente
 */
export function loadClient(clientId) {
    try {
        const filePath = path.join(DATA_DIR, `${clientId}.json`);

        if (!fs.existsSync(filePath)) {
            return { success: false, error: 'Cliente não encontrado' };
        }

        const data = fs.readFileSync(filePath, 'utf-8');
        const client = JSON.parse(data);

        console.log(`✅ Cliente carregado: ${clientId}`);
        return { success: true, client };

    } catch (error) {
        console.error('❌ Erro ao carregar cliente:', error);
        throw error;
    }
}

/**
 * Listar todos os clientes
 */
export function listClients() {
    try {
        const files = fs.readdirSync(DATA_DIR);
        const clients = [];

        files.forEach(file => {
            if (file.endsWith('.json')) {
                const data = fs.readFileSync(path.join(DATA_DIR, file), 'utf-8');
                const client = JSON.parse(data);

                const contact = client.client_info?.contact || {};
                clients.push({
                    id: client.id,
                    owner_id: client.owner_id || null,
                    owner_company_name: client.owner_company_name || null,
                    archived_at: client.archived_at || null,
                    display_name: client.display_name || null,
                    name: client.client_info.name,
                    segment: client.client_info.segment,
                    instagram_url: client.client_info?.instagram_url || null,
                    custom_domain: client.client_info?.custom_domain || null,
                    manager: contact.name || contact.manager || '',
                    phone: contact.phone || '',
                    created_at: client.metadata.created_at,
                    updated_at: client.metadata.updated_at,
                    has_task_mapping: !!client.task_mapping,
                    has_pense: !!client.outputs.pense,
                    has_tvid: !!client.outputs.tvid,
                    has_chatbot: !!client.outputs.chatbot,
                    onboarding_scheduled_at: client.client_info?.onboarding_scheduled_at || null,
                    campaign_state_status: client.campaign_state?.status || null,
                    campaign_state: client.campaign_state || null,
                    media_plan: client.media_plan || null,
                    meta_analytics: client.meta_analytics || null
                });
            }
        });

        // Ordenar: ativos primeiro, arquivados no final. Dentro disso, mais recentes primeiro.
        clients.sort((a, b) => {
            const aArchived = a.archived_at ? 1 : 0;
            const bArchived = b.archived_at ? 1 : 0;
            if (aArchived !== bArchived) return aArchived - bArchived;
            const aCreated = Date.parse(a.created_at || '') || 0;
            const bCreated = Date.parse(b.created_at || '') || 0;
            return bCreated - aCreated;
        });

        // console.log(`✅ ${clients.length} clientes encontrados`);
        return { success: true, clients };

    } catch (error) {
        console.error('❌ Erro ao listar clientes:', error);
        throw error;
    }
}

/**
 * Tenant isolation (MVP):
 * - admin: vê todos os clientes
 * - demais: vê apenas owner_id == requester.id OU owner_company_name == requester.company_name
 */
export function listClientsForRequester(requester) {
    const base = listClients();
    if (!base?.success) return base;

    const role = String(requester?.role || '').toLowerCase();
    if (role === 'admin') return base;

    const requesterId = requester?.id || null;
    const requesterCompany = requester?.company_name || null;

    return {
        success: true,
        clients: (base.clients || []).filter(c =>
            (requesterId && c.owner_id === requesterId) ||
            (requesterCompany && c.owner_company_name === requesterCompany)
        )
    };
}

export function canRequesterAccessClient(requester, clientRecord) {
    const role = String(requester?.role || '').toLowerCase();
    if (role === 'admin') return true;

    const requesterId = requester?.id || null;
    const requesterCompany = requester?.company_name || null;

    return (
        (requesterId && clientRecord?.owner_id === requesterId) ||
        (requesterCompany && clientRecord?.owner_company_name === requesterCompany)
    );
}

function sanitizeClientSegment(rawValue, fallback = 'client') {
    const normalized = String(rawValue || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const safe = normalized
        .replace(/[\\/]+/g, '-')
        .replace(/\.\.+/g, '.')
        .replace(/[^A-Za-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);

    if (!safe || safe === '.' || safe === '..') return fallback;
    return safe;
}

export function normalizeCustomDomain(rawValue) {
    let value = String(rawValue || '').trim().toLowerCase();
    if (!value) return '';

    value = value
        .replace(/^https?:\/\//i, '')
        .replace(/^\/+|\/+$/g, '');

    const slashIndex = value.indexOf('/');
    if (slashIndex >= 0) value = value.slice(0, slashIndex);
    const queryIndex = value.indexOf('?');
    if (queryIndex >= 0) value = value.slice(0, queryIndex);
    const hashIndex = value.indexOf('#');
    if (hashIndex >= 0) value = value.slice(0, hashIndex);
    value = value.replace(/^\*\./, '').replace(/\.$/, '');

    if (!value) return '';

    const isValid = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(value);
    if (!isValid) {
        throw new Error('Domínio inválido. Use apenas host sem protocolo, por exemplo: lp.cliente.com');
    }

    return value;
}

export function findClientByCustomDomain(domain, { excludeClientId = null } = {}) {
    const normalized = normalizeCustomDomain(domain);
    if (!normalized) return { success: false, error: 'Domínio vazio' };

    const files = fs.existsSync(DATA_DIR)
        ? fs.readdirSync(DATA_DIR).filter((file) => file.endsWith('.json'))
        : [];

    for (const fileName of files) {
        try {
            const filePath = path.join(DATA_DIR, fileName);
            const raw = fs.readFileSync(filePath, 'utf-8');
            const client = JSON.parse(raw);
            const clientId = String(client?.id || '').trim();
            if (!clientId) continue;
            if (excludeClientId && String(excludeClientId).trim() === clientId) continue;

            const candidateRaw =
                client?.client_info?.custom_domain ??
                client?.client_info?.customDomain ??
                client?.custom_domain ??
                client?.customDomain ??
                '';
            const candidate = normalizeCustomDomain(candidateRaw);
            if (candidate && candidate === normalized) {
                return { success: true, clientId, domain: normalized, client };
            }
        } catch {
            // ignora arquivos inválidos para não quebrar a busca global
        }
    }

    return { success: false, error: 'Domínio não encontrado', domain: normalized };
}

function escapeHtmlAttribute(value = '') {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function buildTaskbotActionLabel(taskbotName = '', fallback = 'Acionar Taskbot') {
    const raw = String(taskbotName || '').replace(/\s+/g, ' ').trim();
    if (!raw) return fallback;
    if (/^acionar\s+/i.test(raw)) return raw;

    const safeName = raw.length > 42 ? `${raw.slice(0, 39).trim()}...` : raw;
    return `Acionar ${safeName}`;
}

function syncTaskPagesLogoInGeneratedHtml(clientId, logoUrl, taskbotName = '') {
    try {
        const safeClientId = sanitizeClientSegment(clientId, 'client');
        const pagesDir = path.join(process.cwd(), 'data', 'generated-pages', safeClientId);
        if (!fs.existsSync(pagesDir)) {
            return {
                success: true,
                totalFiles: 0,
                updatedFiles: 0,
                message: 'Nenhuma Task Page encontrada para sincronizar logo.'
            };
        }

        const files = fs.readdirSync(pagesDir).filter((fileName) => /\.html$/i.test(fileName));
        let updatedFiles = 0;
        const normalizedLogo = String(logoUrl || '').trim();

        for (const fileName of files) {
            const filePath = path.join(pagesDir, fileName);
            const originalHtml = fs.readFileSync(filePath, 'utf-8');
            let updatedHtml = originalHtml;

            const initialsMatch = updatedHtml.match(/<span class="company-logo-fallback">([^<]*)<\/span>/i);
            const fallbackInitials = (initialsMatch?.[1] || 'LP').trim() || 'LP';
            const logoInner = normalizedLogo
                ? `<img class="company-logo-img" src="${escapeHtmlAttribute(normalizedLogo)}" alt="Logo da empresa" loading="lazy" />`
                : `<span class="company-logo-fallback">${escapeHtmlAttribute(fallbackInitials)}</span>`;

            updatedHtml = updatedHtml.replace(
                /<div class="company-logo"[^>]*>[\s\S]*?<\/div>/i,
                `<div class="company-logo" title="Logo da empresa">${logoInner}</div>`
            );

            const iframeChatbotMatch =
                updatedHtml.match(/<iframe[^>]+src="([^"]+)"[^>]*title="Taskbot"/i) ||
                updatedHtml.match(/<a[^>]+href="([^"]+)"[^>]*>\s*Abrir Chatbot\s*<\/a>/i);
            const chatbotUrl = String(iframeChatbotMatch?.[1] || '').trim();
            const existingLabel = String(
                updatedHtml.match(/<a[^>]+class="btn btn-secondary topbar-taskbot"[^>]*>([^<]+)<\/a>/i)?.[1] || ''
            ).replace(/\s+/g, ' ').trim();
            const taskbotActionLabel = buildTaskbotActionLabel(taskbotName, existingLabel || 'Acionar Taskbot');
            const topbarAction = chatbotUrl
                ? `<a class="btn btn-secondary topbar-taskbot" href="${escapeHtmlAttribute(chatbotUrl)}" target="_blank" rel="noopener">${escapeHtmlAttribute(taskbotActionLabel)}</a>`
                : '';
            const topbarMarkup = `<div class="topbar">
      <div class="company-logo" title="Logo da empresa">${logoInner}</div>
      ${topbarAction}
    </div>`;

            if (/<div class="topbar">/i.test(updatedHtml) && /<section class="hero"/i.test(updatedHtml)) {
                // Reescrita robusta da topbar inteira para evitar duplicações por </div> aninhadas.
                updatedHtml = updatedHtml.replace(
                    /<div class="topbar">[\s\S]*?(?=<section class="hero")/i,
                    `${topbarMarkup}\n\n    `
                );
            } else if (/<section class="hero"/i.test(updatedHtml)) {
                updatedHtml = updatedHtml.replace(
                    /<section class="hero"/i,
                    `${topbarMarkup}\n\n    <section class="hero"`
                );
            }

            const logoStyleBlock = `
    /* TASKPAGES_LOGO_SYNC_START */
    .company-logo {
      width: clamp(156px, 26vw, 280px);
      min-width: 156px;
      height: 74px;
      border-radius: 12px;
      border: 1px solid rgba(148,163,184,0.32);
      background: rgba(5,11,22,0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,0.25);
      padding: 8px 14px;
      flex: 0 0 auto;
    }

    .company-logo-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: center;
      background: transparent;
      padding: 0;
    }

    .company-logo-fallback {
      font-family: var(--font-title);
      font-weight: 800;
      letter-spacing: .04em;
      color: #dbe5f5;
      font-size: .95rem;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
    }

    @media (max-width: 900px) {
      .company-logo {
        width: min(74vw, 220px);
        min-width: 140px;
        height: 64px;
      }
    }
    /* TASKPAGES_LOGO_SYNC_END */`;

            if (/\/\* TASKPAGES_LOGO_SYNC_START \*\/[\s\S]*?\/\* TASKPAGES_LOGO_SYNC_END \*\//i.test(updatedHtml)) {
                updatedHtml = updatedHtml.replace(
                    /\/\* TASKPAGES_LOGO_SYNC_START \*\/[\s\S]*?\/\* TASKPAGES_LOGO_SYNC_END \*\//i,
                    logoStyleBlock.trim()
                );
            } else if (/<\/style>/i.test(updatedHtml)) {
                updatedHtml = updatedHtml.replace(/<\/style>/i, `${logoStyleBlock}\n  </style>`);
            }

            // Migração de template white-label para páginas legadas
            updatedHtml = updatedHtml.replace(/<div class="brand">[\s\S]*?<\/div>/gi, '');
            updatedHtml = updatedHtml.replace(/<footer>[\s\S]*?<\/footer>/gi, '');
            updatedHtml = updatedHtml.replace(/Task Pages<br\/>by Taskdun/gi, 'Visual principal<br/>em preparação');

            if (updatedHtml !== originalHtml) {
                fs.writeFileSync(filePath, updatedHtml, 'utf-8');
                updatedFiles += 1;
            }
        }

        return {
            success: true,
            totalFiles: files.length,
            updatedFiles
        };
    } catch (error) {
        return {
            success: false,
            error: error?.message || String(error)
        };
    }
}

/**
 * Atualizar cliente
 */
export function updateClient(clientId, updates) {
    try {
        const { success, client } = loadClient(clientId);

        if (!success) {
            return { success: false, error: 'Cliente não encontrado' };
        }

        const normalizedUpdates = { ...(updates || {}) };
        if (
            normalizedUpdates.name ||
            normalizedUpdates.segment ||
            normalizedUpdates.contact ||
            normalizedUpdates.monthly_revenue ||
            normalizedUpdates.instagram_url ||
            normalizedUpdates.logo_url ||
            normalizedUpdates.logoUrl ||
            normalizedUpdates.custom_domain ||
            normalizedUpdates.customDomain ||
            normalizedUpdates.taskbot_mode ||
            normalizedUpdates.taskbotMode
        ) {
            normalizedUpdates.client_info = {
                ...(normalizedUpdates.client_info || {}),
                ...(normalizedUpdates.name ? { name: normalizedUpdates.name } : {}),
                ...(normalizedUpdates.segment ? { segment: normalizedUpdates.segment } : {}),
                ...(normalizedUpdates.contact ? { contact: normalizedUpdates.contact } : {}),
                ...(normalizedUpdates.monthly_revenue ? { monthly_revenue: normalizedUpdates.monthly_revenue } : {}),
                ...(normalizedUpdates.instagram_url ? { instagram_url: normalizedUpdates.instagram_url } : {}),
                ...(normalizedUpdates.logo_url ? { logo_url: normalizedUpdates.logo_url } : {}),
                ...(normalizedUpdates.logoUrl ? { logo_url: normalizedUpdates.logoUrl } : {}),
                ...(normalizedUpdates.custom_domain ? { custom_domain: normalizedUpdates.custom_domain } : {}),
                ...(normalizedUpdates.customDomain ? { custom_domain: normalizedUpdates.customDomain } : {}),
                ...(normalizedUpdates.taskbot_mode ? { taskbot_mode: normalizedUpdates.taskbot_mode } : {}),
                ...(normalizedUpdates.taskbotMode ? { taskbot_mode: normalizedUpdates.taskbotMode } : {})
            };
        }

        if (normalizedUpdates.pense || normalizedUpdates.tvid || normalizedUpdates.chatbot || normalizedUpdates.images) {
            normalizedUpdates.outputs = {
                ...(normalizedUpdates.outputs || {}),
                ...(normalizedUpdates.pense ? { pense: normalizedUpdates.pense } : {}),
                ...(normalizedUpdates.tvid ? { tvid: normalizedUpdates.tvid } : {}),
                ...(normalizedUpdates.chatbot ? { chatbot: normalizedUpdates.chatbot } : {}),
                ...(normalizedUpdates.images ? { images: normalizedUpdates.images } : {})
            };
        }
        if (normalizedUpdates.task_pages) {
            normalizedUpdates.outputs = {
                ...(normalizedUpdates.outputs || {}),
                task_pages: normalizedUpdates.task_pages
            };
        }

        const updatedClient = {
            ...client,
            ...(normalizedUpdates.archived_at !== undefined ? { archived_at: normalizedUpdates.archived_at } : {}),
            metadata: {
                ...client.metadata,
                updated_at: new Date().toISOString()
            },
            client_info: {
                ...(client.client_info || {}),
                ...(normalizedUpdates.client_info || {})
            },
            task_mapping: normalizedUpdates.task_mapping !== undefined
                ? normalizedUpdates.task_mapping
                : client.task_mapping,
            campaign_state: {
                ...(client.campaign_state || {}),
                ...(normalizedUpdates.campaign_state || {}),
                ...(normalizedUpdates.campaign_state ? { updated_at: new Date().toISOString() } : {})
            },
            media_plan: {
                ...(client.media_plan || {}),
                ...(normalizedUpdates.media_plan || {})
            },
            meta_launch: {
                ...(client.meta_launch || {}),
                ...(normalizedUpdates.meta_launch || {})
            },
            meta_analytics: {
                ...(client.meta_analytics || {}),
                ...(normalizedUpdates.meta_analytics || {})
            },
            outputs: {
                ...(client.outputs || {}),
                ...(normalizedUpdates.outputs || {})
            }
        };

        const customDomainFromUpdate =
            normalizedUpdates?.client_info?.custom_domain ??
            normalizedUpdates?.client_info?.customDomain;

        if (customDomainFromUpdate !== undefined) {
            const normalizedCustomDomain = normalizeCustomDomain(customDomainFromUpdate);
            if (normalizedCustomDomain) {
                const conflict = findClientByCustomDomain(normalizedCustomDomain, { excludeClientId: clientId });
                if (conflict?.success) {
                    throw new Error(`Domínio personalizado já está em uso por outro cliente (${conflict.clientId}).`);
                }
                updatedClient.client_info.custom_domain = normalizedCustomDomain;
            } else {
                updatedClient.client_info.custom_domain = null;
            }
        }

        const logoFromUpdateValue =
            normalizedUpdates?.client_info?.logo_url ??
            normalizedUpdates?.client_info?.logoUrl;
        if (logoFromUpdateValue !== undefined && updatedClient?.outputs) {
            const normalizedLogoValue = String(logoFromUpdateValue || '').trim();

            if (updatedClient.outputs?.task_pages?.data && typeof updatedClient.outputs.task_pages.data === 'object') {
                updatedClient.outputs.task_pages.data.company_logo_url = normalizedLogoValue;
            } else if (updatedClient.outputs?.task_pages && typeof updatedClient.outputs.task_pages === 'object') {
                updatedClient.outputs.task_pages.company_logo_url = normalizedLogoValue;
            }
        }

        const result = saveClient(updatedClient);

        const logoFromUpdate =
            normalizedUpdates?.client_info?.logo_url ??
            normalizedUpdates?.client_info?.logoUrl;

        if (logoFromUpdate !== undefined) {
            const chatbotName =
                updatedClient?.outputs?.chatbot?.data?.bot_name ||
                updatedClient?.outputs?.chatbot?.data?.chatbot_config?.nome ||
                '';
            const syncResult = syncTaskPagesLogoInGeneratedHtml(clientId, logoFromUpdate, chatbotName);
            if (!syncResult.success) {
                console.warn(`⚠️ Não foi possível sincronizar logo nas Task Pages (${clientId}): ${syncResult.error}`);
            }
            return {
                ...result,
                task_pages_logo_sync: syncResult
            };
        }

        return result;

    } catch (error) {
        console.error('❌ Erro ao atualizar cliente:', error);
        throw error;
    }
}

/**
 * Deletar cliente (LGPD - Direito ao esquecimento)
 */
export function deleteClient(clientId) {
    try {
        const filePath = path.join(DATA_DIR, `${clientId}.json`);

        if (!fs.existsSync(filePath)) {
            return { success: false, error: 'Cliente não encontrado' };
        }

        // Backup antes de deletar
        const backupPath = path.join(DATA_DIR, 'deleted', `${clientId}_${Date.now()}.json`);
        if (!fs.existsSync(path.dirname(backupPath))) {
            fs.mkdirSync(path.dirname(backupPath), { recursive: true });
        }
        fs.copyFileSync(filePath, backupPath);

        // Deletar arquivo
        fs.unlinkSync(filePath);

        console.log(`✅ Cliente deletado: ${clientId}`);
        console.log(`📦 Backup salvo em: ${backupPath}`);

        return { success: true, message: 'Cliente deletado com sucesso' };

    } catch (error) {
        console.error('❌ Erro ao deletar cliente:', error);
        throw error;
    }
}

/**
 * Exportar dados do cliente (LGPD - Portabilidade)
 */
export function exportClientData(clientId, format = 'json') {
    try {
        const { success, client } = loadClient(clientId);

        if (!success) {
            return { success: false, error: 'Cliente não encontrado' };
        }

        const exportPath = path.join(DATA_DIR, 'exports', `${clientId}_${Date.now()}.${format}`);
        if (!fs.existsSync(path.dirname(exportPath))) {
            fs.mkdirSync(path.dirname(exportPath), { recursive: true });
        }

        if (format === 'json') {
            fs.writeFileSync(exportPath, JSON.stringify(client, null, 2));
        }
        // TODO: Adicionar exportação em PDF

        console.log(`✅ Dados exportados: ${exportPath}`);
        return { success: true, exportPath };

    } catch (error) {
        console.error('❌ Erro ao exportar dados:', error);
        throw error;
    }
}

/**
 * Salvar imagem gerada
 */
export function saveImage(imageData, clientId, imageName) {
    try {
        const clientImagesDir = path.join(IMAGES_DIR, clientId);
        if (!fs.existsSync(clientImagesDir)) {
            fs.mkdirSync(clientImagesDir, { recursive: true });
        }

        const imagePath = path.join(clientImagesDir, `${imageName}.png`);

        // Se imageData for base64
        if (imageData.startsWith('data:image')) {
            const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
            fs.writeFileSync(imagePath, base64Data, 'base64');
        } else {
            fs.writeFileSync(imagePath, imageData);
        }

        console.log(`✅ Imagem salva: ${imagePath}`);
        return { success: true, imagePath };

    } catch (error) {
        console.error('❌ Erro ao salvar imagem:', error);
        throw error;
    }
}

function sanitizeFilenameBase(value = 'avatar') {
    const normalized = String(value || 'avatar')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);

    return normalized || 'avatar';
}

/**
 * Salva avatar enviado via painel (base64 data URL)
 * Retorna URL pública via /api/images
 */
export function saveTypebotAvatarFromBase64({ clientId, dataBase64, filename = 'avatar' }) {
    const safeClientId = String(clientId || '').trim();
    if (!safeClientId) {
        return { success: false, error: 'clientId é obrigatório' };
    }

    const payload = String(dataBase64 || '').trim();
    const match = payload.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
    if (!match) {
        return { success: false, error: 'Formato inválido. Envie um data URL base64 de imagem.' };
    }

    const mimeType = String(match[1] || '').toLowerCase();
    const extension = MIME_TO_EXTENSION[mimeType];
    if (!extension) {
        return { success: false, error: `Tipo de imagem não suportado: ${mimeType}` };
    }

    const base64Part = match[2];
    let buffer;
    try {
        buffer = Buffer.from(base64Part, 'base64');
    } catch (error) {
        return { success: false, error: 'Base64 inválido' };
    }

    if (!buffer || !buffer.length) {
        return { success: false, error: 'Imagem vazia' };
    }

    if (buffer.length > MAX_TYPEBOT_AVATAR_BYTES) {
        return { success: false, error: `Imagem excede limite de ${Math.floor(MAX_TYPEBOT_AVATAR_BYTES / (1024 * 1024))}MB` };
    }

    const avatarDir = path.join(IMAGES_DIR, safeClientId, 'typebot');
    if (!fs.existsSync(avatarDir)) {
        fs.mkdirSync(avatarDir, { recursive: true });
    }

    const baseName = sanitizeFilenameBase(filename);
    const outputName = `${baseName}-${Date.now()}.${extension}`;
    const outputPath = path.join(avatarDir, outputName);
    fs.writeFileSync(outputPath, buffer);

    const url = `/api/images/${safeClientId}/typebot/${outputName}`;
    return {
        success: true,
        clientId: safeClientId,
        mimeType,
        sizeBytes: buffer.length,
        filename: outputName,
        path: outputPath,
        url
    };
}

/**
 * Gerar ID único
 */
function generateId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Estatísticas do sistema
 */
export function getSystemStats() {
    try {
        const clients = (listClients().clients || []).filter(c => !c.archived_at);

        const stats = {
            total_clients: clients.length,
            clients_with_pense: clients.filter(c => c.has_pense).length,
            clients_with_tvid: clients.filter(c => c.has_tvid).length,
            clients_with_chatbot: clients.filter(c => c.has_chatbot).length,
            storage_used: getDirectorySize(DATA_DIR),
            images_stored: getDirectorySize(IMAGES_DIR)
        };

        return { success: true, stats };

    } catch (error) {
        console.error('❌ Erro ao obter estatísticas:', error);
        throw error;
    }
}

/**
 * Calcular tamanho de diretório
 */
function getDirectorySize(dirPath) {
    let size = 0;

    function calculateSize(dir) {
        const files = fs.readdirSync(dir);
        files.forEach(file => {
            const filePath = path.join(dir, file);
            const stats = fs.statSync(filePath);
            if (stats.isDirectory()) {
                calculateSize(filePath);
            } else {
                size += stats.size;
            }
        });
    }

    calculateSize(dirPath);
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
}
