import fs from 'fs/promises';
import path from 'path';
import net from 'net';

async function readJsonIfExists(candidates = []) {
  for (const filePath of candidates) {
    if (!filePath) continue;
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(raw);
    } catch {
      // try next
    }
  }
  return null;
}

function normalizePense(payload) {
  if (!payload || typeof payload !== 'object') return {};
  return (
    payload?.pense?.data ||
    payload?.pense ||
    payload?.data ||
    payload
  );
}

function normalizeTvid(payload) {
  if (!payload || typeof payload !== 'object') return {};
  return (
    payload?.tvid?.data ||
    payload?.tvid ||
    payload?.data ||
    payload
  );
}

async function isPortOpen(host, port, timeoutMs = 1200) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const done = (value) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      resolve(value);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
    socket.connect(Number(port), host);
  });
}

async function main() {
  const cwd = process.cwd();
  const argPense = process.argv[2] ? path.resolve(cwd, process.argv[2]) : null;
  const argTvid = process.argv[3] ? path.resolve(cwd, process.argv[3]) : null;
  const clientId = String(process.argv[4] || 'preview-local').trim();
  const companyNameArg = String(process.argv[5] || '').trim();

  const pense = await readJsonIfExists([
    argPense,
    path.resolve(cwd, '../PENSE-USER.json'),
    path.resolve(cwd, 'PENSE-USER.json'),
    path.resolve(cwd, 'resultados_simbiose', 'nexus_made', 'user_pense', `${clientId}-pense.json`)
  ]);

  const tvid = await readJsonIfExists([
    argTvid,
    path.resolve(cwd, '../TVID-USER.json'),
    path.resolve(cwd, 'TVID-USER.json'),
    path.resolve(cwd, 'resultados_simbiose', 'nexus_made', 'user_tvid', `${clientId}-tvid.json`)
  ]);

  if (!pense) {
    throw new Error(
      'Não foi possível localizar P.E.N.S.E. para preview. Passe o caminho como 1º argumento.'
    );
  }

  // O serviço do Nexus exige OPENAI_API_KEY na inicialização mesmo sem chamada de inferência.
  if (!process.env.OPENAI_API_KEY) {
    process.env.OPENAI_API_KEY = 'preview-local-key';
  }

  const { default: nexusSOService } = await import('../src/services/nexusSO.service.js');

  const penseData = normalizePense(pense);
  const tvidData = normalizeTvid(tvid || {});
  const companyName =
    companyNameArg ||
    pense?.cliente?.nome_empresa ||
    penseData?.cliente?.nome_empresa ||
    'Taskdun Preview';

  const result = await nexusSOService._generateTaskPagesOutput({
    clientId,
    companyName,
    penseData,
    tvidData,
    tvidFormatted: tvidData,
    savedImages: [],
    chatbotViewerUrl: ''
  });

  const port = process.env.PORT || '3000';
  const previewPath = result?.preview_url || result?.previewUrl || '';
  const localUrl = previewPath ? `http://localhost:${port}${previewPath}` : '(sem URL)';
  const backendOnline = await isPortOpen('127.0.0.1', Number(port));

  console.log('✅ Preview da Task Page gerado com sucesso.');
  console.log(`Client ID: ${clientId}`);
  console.log(`Empresa: ${companyName}`);
  console.log(`Arquivo: ${result?.local_path || result?.localPath || 'N/A'}`);
  console.log(`URL local: ${localUrl}`);
  if (!backendOnline) {
    console.log(`⚠️ Backend local parece OFFLINE na porta ${port}. Rode: npm start (em backend).`);
  }
}

main().catch((error) => {
  console.error('❌ Erro ao gerar preview da Task Page:', error.message);
  process.exit(1);
});
