import express from 'express';
import fs from 'fs';
import path from 'path';

const router = express.Router();

function isNonEmpty(value) {
  return String(value || '').trim().length > 0;
}

function isLikelyPlaceholder(value) {
  const v = String(value || '').toLowerCase();
  if (!v) return true;
  return (
    v.includes('sua_chave') ||
    v.includes('seu_') ||
    v.includes('cole_') ||
    v.includes('change_me') ||
    v.includes('_aqui')
  );
}

router.get('/integrations', async (req, res) => {
  const typebot = {
    baseUrl: process.env.TYPEBOT_BASE_URL || null,
    viewerBaseUrl: process.env.TYPEBOT_VIEWER_BASE_URL || null,
    workspaceId: process.env.TYPEBOT_WORKSPACE_ID || null,
    templateId: process.env.TYPEBOT_TEMPLATE_ID || null,
    hasApiToken: isNonEmpty(process.env.TYPEBOT_API_TOKEN) && !isLikelyPlaceholder(process.env.TYPEBOT_API_TOKEN),
    templateReachable: null
  };

  if (
    isNonEmpty(typebot.baseUrl) &&
    isNonEmpty(typebot.templateId) &&
    typebot.hasApiToken
  ) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const url = `${String(typebot.baseUrl).replace(/\/+$/, '')}/api/v1/typebots/${encodeURIComponent(typebot.templateId)}`;
      const resp = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${process.env.TYPEBOT_API_TOKEN}`
        }
      });
      clearTimeout(timeout);
      typebot.templateReachable = resp.ok;
    } catch (_) {
      typebot.templateReachable = false;
    }
  }

  const chatwootUrl = process.env.TASKTALK_PUBLIC_URL || 'https://tasktalk.taskdun.com.br';
  const tasktalk = {
    publicUrl: chatwootUrl,
    embedHostAllowed: 'https://app.taskdun.com.br',
    isConfigured: /^https?:\/\//i.test(chatwootUrl),
    reachable: false
  };

  if (tasktalk.isConfigured) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const resp = await fetch(chatwootUrl, { method: 'GET', signal: controller.signal });
      clearTimeout(timeout);
      tasktalk.reachable = resp.ok || resp.status === 401 || resp.status === 403;
    } catch (_) {
      tasktalk.reachable = false;
    }
  }

  const billing = {
    provider: process.env.PAYMENTS_PROVIDER || 'asaas',
    asaasEnv: process.env.ASAAS_ENV || 'sandbox',
    hasApiKey: isNonEmpty(process.env.ASAAS_API_KEY) && !isLikelyPlaceholder(process.env.ASAAS_API_KEY),
    hasWebhookToken: isNonEmpty(process.env.ASAAS_WEBHOOK_TOKEN) && !isLikelyPlaceholder(process.env.ASAAS_WEBHOOK_TOKEN)
  };

  const storageBase = path.join(process.cwd(), 'data');
  const storage = {
    basePath: storageBase,
    readable: false,
    writable: false,
    clientsExists: false,
    usersExists: false
  };

  try {
    fs.accessSync(storageBase, fs.constants.R_OK);
    storage.readable = true;
  } catch (_) {
    storage.readable = false;
  }

  try {
    fs.mkdirSync(storageBase, { recursive: true });
    const healthFile = path.join(storageBase, '.healthcheck.tmp');
    fs.writeFileSync(healthFile, String(Date.now()));
    fs.unlinkSync(healthFile);
    storage.writable = true;
  } catch (_) {
    storage.writable = false;
  }

  storage.clientsExists = fs.existsSync(path.join(storageBase, 'clients'));
  storage.usersExists = fs.existsSync(path.join(storageBase, 'users'));

  const checks = {
    typebotReady:
      isNonEmpty(typebot.baseUrl) &&
      isNonEmpty(typebot.viewerBaseUrl) &&
      isNonEmpty(typebot.workspaceId) &&
      isNonEmpty(typebot.templateId) &&
      typebot.hasApiToken &&
      typebot.templateReachable === true,
    tasktalkReady: tasktalk.isConfigured && tasktalk.reachable,
    billingReady: billing.hasApiKey && billing.hasWebhookToken,
    storageReady: storage.readable && storage.writable
  };

  const status = Object.values(checks).every(Boolean) ? 'ok' : 'degraded';

  res.json({
    success: true,
    status,
    timestamp: new Date().toISOString(),
    checks,
    integrations: {
      typebot,
      tasktalk,
      billing,
      storage
    }
  });
});

export default router;
