#!/usr/bin/env node
/* Read-only consistency audit for MVP JSON storage. */
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const dataDir = path.join(root, 'data');

function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (_) {
    return fallback;
  }
}

function readJsonFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({
      file: path.join(dirPath, f),
      name: f,
      data: readJson(path.join(dirPath, f), null)
    }))
    .filter((x) => x.data);
}

function safeList(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs.readdirSync(dirPath);
}

function main() {
  const usersDir = path.join(dataDir, 'users');
  const clientsDir = path.join(dataDir, 'clients');
  const tasktalkFile = path.join(dataDir, 'tasktalk', 'tasktalk_requests.json');
  const billingDir = path.join(dataDir, 'billing');
  const outputsDir = path.join(root, 'resultados_simbiose', 'output_completo');

  const users = readJsonFiles(usersDir).map((x) => x.data);
  const clients = readJsonFiles(clientsDir).map((x) => x.data);
  const tasktalk = readJson(tasktalkFile, { requests: [] }) || { requests: [] };
  const outputFiles = readJsonFiles(outputsDir).map((x) => x.data);
  const billingFiles = safeList(billingDir);

  const findings = [];

  const userIds = new Set(users.map((u) => u.id).filter(Boolean));
  const activeTaskTalkUsers = users.filter(
    (u) => String(u.tasktalk_status || '').toLowerCase() === 'active'
  );
  const requestUserIds = new Set(
    (tasktalk.requests || []).map((r) => r?.user?.id).filter(Boolean)
  );

  for (const u of activeTaskTalkUsers) {
    if (!requestUserIds.has(u.id)) {
      findings.push({
        severity: 'warning',
        type: 'TASKTALK_ACTIVE_WITHOUT_REQUEST',
        userId: u.id,
        email: u.email || null
      });
    }
  }

  for (const c of clients) {
    if (!c.owner_id) {
      findings.push({
        severity: 'warning',
        type: 'CLIENT_WITHOUT_OWNER',
        clientId: c.id || null,
        clientName: c?.client_info?.name || null
      });
    } else if (!userIds.has(c.owner_id)) {
      findings.push({
        severity: 'warning',
        type: 'CLIENT_OWNER_NOT_FOUND',
        clientId: c.id || null,
        ownerId: c.owner_id
      });
    }
  }

  for (const out of outputFiles) {
    const typebot = out?.chatbot?.metadata?.typebot || out?.chatbot?.data?.typebot || null;
    const hasTypebotMeta = !!typebot;
    const hasViewer = !!typebot?.viewerUrl;
    const status = typebot?.status || null;
    if (hasTypebotMeta && status === 'created' && !hasViewer) {
      findings.push({
        severity: 'warning',
        type: 'TYPEBOT_CREATED_WITHOUT_VIEWER_URL',
        client: out?.cliente?.nome_empresa || null
      });
    }
  }

  const summary = {
    users: users.length,
    clients: clients.length,
    tasktalkRequests: (tasktalk.requests || []).length,
    billingFiles: billingFiles.length,
    outputs: outputFiles.length,
    findings: findings.length
  };

  const report = {
    generatedAt: new Date().toISOString(),
    summary,
    findings
  };

  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

main();

