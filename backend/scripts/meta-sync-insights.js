import dotenv from 'dotenv';
import { listClients, loadClient } from '../src/services/storage.service.js';
import { syncMetaInsightsForClient } from '../src/services/meta-ads.service.js';

dotenv.config();

function parseArgs(argv = []) {
    const output = {};
    for (const arg of argv) {
        if (!arg.startsWith('--')) continue;
        const eqIndex = arg.indexOf('=');
        if (eqIndex === -1) {
            const key = arg.slice(2).trim();
            if (key) output[key] = true;
            continue;
        }
        const key = arg.slice(2, eqIndex).trim();
        const value = arg.slice(eqIndex + 1).trim();
        if (key) output[key] = value;
    }
    return output;
}

function parseIntSafe(value, fallback) {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function parseBoolean(value, fallback = false) {
    if (value === undefined || value === null || value === '') return fallback;
    const normalized = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'n', 'off'].includes(normalized)) return false;
    return fallback;
}

function resolveSyncTargets(rawClientIds = '') {
    return String(rawClientIds || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const targetClientIds = resolveSyncTargets(args.clients);
    const limitClients = parseIntSafe(args.limitClients, 0);

    const syncOptions = {
        level: args.level || 'campaign',
        datePreset: args.datePreset || 'last_30d',
        since: args.since || null,
        until: args.until || null,
        fetchAll: parseBoolean(args.fetchAll, true),
        maxPages: parseIntSafe(args.maxPages, 30),
        limit: parseIntSafe(args.limit, 500)
    };

    const listed = listClients();
    const allClients = Array.isArray(listed?.clients) ? listed.clients : [];

    const candidates = allClients.filter((summary) => {
        if (targetClientIds.length > 0 && !targetClientIds.includes(summary.id)) return false;
        return true;
    });

    const scopedCandidates = limitClients > 0 ? candidates.slice(0, limitClients) : candidates;

    console.log(`🔄 Meta Sync: ${scopedCandidates.length} cliente(s) elegíveis para verificação.`);

    let processed = 0;
    let skipped = 0;
    let failed = 0;

    for (const clientSummary of scopedCandidates) {
        const clientId = clientSummary.id;
        const loaded = loadClient(clientId);
        if (!loaded?.success || !loaded.client) {
            console.warn(`⚠️ Cliente não encontrado no storage: ${clientId}`);
            skipped += 1;
            continue;
        }

        const integration = loaded.client?.integrations?.meta_ads || null;
        if (!integration || integration.status !== 'connected') {
            console.log(`↪️  Skip ${clientId}: Meta não conectada.`);
            skipped += 1;
            continue;
        }

        try {
            const result = await syncMetaInsightsForClient(clientId, syncOptions);
            processed += 1;
            console.log(
                `✅ ${clientId}: rows=${result.total_rows} inserted=${result.inserted} updated=${result.updated} run=${result.sync_run?.id || 'n/a'}`
            );
        } catch (error) {
            failed += 1;
            console.error(`❌ ${clientId}: ${error?.message || error}`);
        }
    }

    console.log('\n📊 Resumo Meta Sync');
    console.log(`   Processados: ${processed}`);
    console.log(`   Pulados: ${skipped}`);
    console.log(`   Falhas: ${failed}`);

    if (failed > 0) {
        process.exitCode = 1;
    }
}

main().catch((error) => {
    console.error(`❌ Erro fatal no meta-sync-insights: ${error?.message || error}`);
    process.exitCode = 1;
});

