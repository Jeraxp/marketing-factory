import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { findUserById, updateUserById } from './auth.service.js';

const TASKTALK_DIR = path.join(process.cwd(), 'data', 'tasktalk');
const REQUESTS_PATH = path.join(TASKTALK_DIR, 'tasktalk_requests.json');

if (!fs.existsSync(TASKTALK_DIR)) {
  fs.mkdirSync(TASKTALK_DIR, { recursive: true });
}

function loadRequests() {
  if (!fs.existsSync(REQUESTS_PATH)) return { requests: [] };
  return JSON.parse(fs.readFileSync(REQUESTS_PATH, 'utf-8'));
}

function saveRequests(data) {
  fs.writeFileSync(
    REQUESTS_PATH,
    JSON.stringify({ ...(data || {}), updated_at: new Date().toISOString() }, null, 2)
  );
}

export function listTaskTalkRequests() {
  const data = loadRequests();
  return data.requests || [];
}

export function createTaskTalkRequest({ userId, type, channelType, details, message }) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const requestId = crypto.randomUUID();
  const payload = {
    id: requestId,
    type,
    channelType: channelType || null,
    details: details || null,
    message: message || null,
    status: 'open',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      company_name: user.company_name || null
    },
    created_at: new Date().toISOString()
  };

  const data = loadRequests();
  data.requests = data.requests || [];
  data.requests.unshift(payload);
  saveRequests(data);

  if (type === 'activation') {
    updateUserById(userId, { tasktalk_status: 'requested' });
  }

  return payload;
}

export function setTaskTalkStatus({ userId, status, accountId, notes }) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const normalizedStatus = String(status || '').toLowerCase();
  const allowed = ['none', 'requested', 'pending', 'active', 'blocked'];
  if (!allowed.includes(normalizedStatus)) {
    throw new Error('Status inválido');
  }

  return updateUserById(userId, {
    tasktalk_status: normalizedStatus,
    tasktalk_enabled: normalizedStatus === 'active',
    tasktalk_account_id: accountId || user.tasktalk_account_id || null,
    tasktalk_notes: notes ?? user.tasktalk_notes ?? null
  });
}

