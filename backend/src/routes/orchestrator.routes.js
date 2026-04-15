import express from 'express';
import { orchestrateAlcateia } from '../services/simbiose-orchestrator.service.js';
import fs from 'fs';
import path from 'path';

import { updateClient, loadClient, saveClient, canRequesterAccessClient } from '../services/storage.service.js';
import { authenticateToken, findUserById, isSuperAdmin } from '../services/auth.service.js';
import { checkSufficientBalance, deductTaskCoins, adminAdjustTaskCoins, ORCHESTRATION_COST_TC } from '../services/billing.service.js';
import { normalizeTaskMapping } from '../utils/taskMappingNormalizer.js';

const router = express.Router();

/**
 * POST /api/alcateia/generate-complete
 * Orquestra os 3 agentes: Dunner → Taskelangelo → Fluxen
 */
router.post('/generate-complete', authenticateToken, async (req, res) => {
    let coinDebited = false;
    let mappedNameForRollback = 'unknown';

    try {
        const rawTaskMapping = req.body?.taskMapping || {};
        const taskMapping = normalizeTaskMapping(rawTaskMapping);
        mappedNameForRollback = taskMapping?.nome_empresa || 'unknown';

        // Validação básica
        if (!taskMapping || !taskMapping.nome_empresa) {
            return res.status(400).json({
                success: false,
                error: 'Task Mapping com nome_empresa é obrigatório'
            });
        }

        // Tenant guard: se veio clientId, checar se pertence ao requester (exceto admin)
        const requester = findUserById(req.user.id);
        if (taskMapping.clientId && requester) {
            const existing = await loadClient(taskMapping.clientId);
            if (existing.success) {
                if (existing.client?.archived_at) {
                    return res.status(409).json({ success: false, error: 'Cliente arquivado. Reative para orquestrar.' });
                }
                if (!canRequesterAccessClient(requester, existing.client)) {
                    return res.status(403).json({ success: false, error: 'Acesso negado ao clientId informado' });
                }
            }
        }

        // Persistir Task Mapping antes da execução para manter rastreabilidade
        // e permitir que Task Pages resolva logo do cliente quando já enviada.
        if (taskMapping.clientId) {
            const logoUrl = String(taskMapping.logo_url || taskMapping.logoUrl || '').trim();
            const taskbotMode = String(
                taskMapping.taskbot_mode ||
                taskMapping.taskbotMode ||
                taskMapping.task_pages_taskbot_mode ||
                taskMapping.taskPagesTaskbotMode ||
                ''
            )
                .trim()
                .toLowerCase();
            const normalizedTaskbotMode = ['inline', 'bubble', 'both'].includes(taskbotMode)
                ? taskbotMode
                : '';
            const preOrchestrationUpdate = {
                task_mapping: taskMapping,
                campaign_state: {
                    status: 'rascunho',
                    approved_at: null,
                    launched_at: null
                },
                media_plan: {
                    channel: 'meta',
                    daily_budget: taskMapping.orcamento_diario || null
                },
                ...(logoUrl
                    ? {
                        client_info: {
                            logo_url: logoUrl
                        }
                    }
                    : {}),
                ...(normalizedTaskbotMode
                    ? {
                        client_info: {
                            ...(logoUrl ? { logo_url: logoUrl } : {}),
                            taskbot_mode: normalizedTaskbotMode
                        }
                    }
                    : {})
            };

            try {
                await updateClient(taskMapping.clientId, preOrchestrationUpdate);
            } catch (persistError) {
                console.warn(`⚠️ Não foi possível persistir task_mapping pré-orquestração (${taskMapping.clientId}): ${persistError?.message || persistError}`);
            }
        }

        const requesterIsSuperAdmin = Boolean(
            (requester && isSuperAdmin(requester)) ||
            String(req.user?.role || '').toLowerCase() === 'admin'
        );

        if (requesterIsSuperAdmin) {
            console.log(`👑 Super Admin detectado (user=${req.user.id}) — bypass de cobrança Task Coins habilitado`);
        } else {
            // Billing guard: dedução ANTES da execução com audit trail completo.
            const balanceCheck = checkSufficientBalance(req.user.id, ORCHESTRATION_COST_TC);
            if (!balanceCheck.sufficient) {
                return res.status(402).json({
                    success: false,
                    error: `Saldo insuficiente de Task Coins. Necessário: ${ORCHESTRATION_COST_TC}. Atual: ${balanceCheck.balance}.`,
                    code: 'INSUFFICIENT_TASK_COINS',
                    required: ORCHESTRATION_COST_TC,
                    current: balanceCheck.balance,
                    deficit: balanceCheck.deficit
                });
            }

            // Deduzir ANTES da orquestração (previne execução sem saldo)
            const coinDeduction = deductTaskCoins(
                req.user.id,
                ORCHESTRATION_COST_TC,
                `orquestracao_full_block_${taskMapping.nome_empresa || 'unknown'}`
            );
            coinDebited = Boolean(coinDeduction?.success);
            console.log(`💸 Task Coins debitados ANTES: -${ORCHESTRATION_COST_TC} (user=${req.user.id}). Novo saldo: ${coinDeduction.newBalance}`);
        }

        console.log('🐺 Requisição recebida para orquestração completa');
        console.log(`📊 Cliente: ${taskMapping.nome_empresa} (ID: ${taskMapping.clientId || 'Novo'})`);

        if (!taskMapping.clientId) {
            const slug = String(taskMapping.nome_empresa || 'campanha')
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '') || 'campanha';
            const safeSlug = slug.slice(0, 64).replace(/-+$/g, '') || 'campanha';
            const newClientId = `${safeSlug}-${Date.now()}`;
            const ownerCompanyName = requester?.company_name || req.user?.company_name || null;
            const preSave = saveClient({
                id: newClientId,
                owner_id: req.user.id,
                owner_company_name: ownerCompanyName,
                display_name: taskMapping.display_name || null,
                name: taskMapping.nome_empresa,
                segment: taskMapping.segmento || 'Geral',
                task_mapping: taskMapping,
                campaign_state: {
                    status: 'rascunho',
                    approved_at: null,
                    launched_at: null
                },
                media_plan: {
                    channel: 'meta',
                    selected_creative_ids: [],
                    landing_url: null,
                    daily_budget: taskMapping.orcamento_diario || null,
                    page_id: null,
                    instagram_actor_id: null
                },
                client_info: {
                    name: taskMapping.nome_empresa,
                    segment: taskMapping.segmento || 'Geral'
                },
                outputs: {}
            });
            if (!preSave?.success) {
                throw new Error(`Falha ao pré-criar cliente: ${preSave?.error || 'desconhecido'}`);
            }
            taskMapping.clientId = newClientId;
            console.log(`🆕 Cliente pré-criado: ${newClientId} (owner=${req.user.id})`);
        }

        // Orquestrar Simbiose (NexusSO já salva em resultados_simbiose/output_completo)
        const result = await orchestrateAlcateia(taskMapping);

        // Output salvo automaticamente pelo NexusSO em: resultados_simbiose/output_completo/simbiose-complete-*.json
        console.log(`✅ Orquestração concluída para: ${taskMapping.nome_empresa}`);

        // CRITICAL: Persist to Client Storage for Dashboard visibility
        if (result.cliente && result.cliente.id) {
            try {
                console.log(`💾 Salvando outputs no storage do cliente: ${result.cliente.id}`);
                const selectedCreativeIds = Array.isArray(result.frontend?.images)
                    ? result.frontend.images.map((_, index) => index + 1)
                    : [];
                const landingUrl =
                    result.frontend?.task_pages?.data?.public_url ||
                    result.frontend?.task_pages?.data?.publicUrl ||
                    result.frontend?.task_pages?.public_url ||
                    result.frontend?.task_pages?.publicUrl ||
                    null;
                const updateResult = await updateClient(result.cliente.id, {
                    task_mapping: taskMapping,
                    outputs: result.frontend,
                    campaign_state: {
                        status: 'revisao',
                        approved_at: null,
                        launched_at: null
                    },
                    media_plan: {
                        channel: 'meta',
                        selected_creative_ids: selectedCreativeIds,
                        landing_url: landingUrl,
                        daily_budget: taskMapping.orcamento_diario || null,
                        page_id: null,
                        instagram_actor_id: null
                    },
                    meta_launch: {
                        preview: null,
                        result: null
                    }
                });
                if (updateResult?.success) {
                    console.log('✅ Storage atualizado com sucesso.');
                } else {
                    console.error(`⚠️ updateClient retornou falha: ${updateResult?.error || 'desconhecido'}`);
                }
            } catch (storageError) {
                console.error('⚠️ Falha ao atualizar storage do cliente:', storageError.message);
            }
        }

        res.json({
            ...result,
            clientId: result?.cliente?.id || taskMapping.clientId || null
        });

    } catch (error) {
        if (coinDebited) {
            try {
                const rollback = adminAdjustTaskCoins(
                    req.user.id,
                    ORCHESTRATION_COST_TC,
                    `rollback_orquestracao_falha_${mappedNameForRollback}`
                );
                console.warn(`↩️ Rollback Task Coins aplicado após falha: +${ORCHESTRATION_COST_TC} (novo saldo: ${rollback?.task_coins ?? 'N/A'})`);
            } catch (rollbackError) {
                console.error('❌ Falha ao aplicar rollback de Task Coins:', rollbackError);
            }
        }

        console.error('❌ Erro na rota /generate-complete:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/alcateia/health
 * Health check da orquestração
 */
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'ALCATEIA_ORCHESTRATOR',
        agents: {
            dunner: 'online',
            taskelangelo: 'online',
            nexus: 'online'
        },
        status: 'ready',
        message: 'Alcateia IAHT™ pronta para caçar',
        timestamp: new Date().toISOString()
    });
});

export default router;
