import fs from 'fs';
import path from 'path';
import { isSuperAdmin } from './auth.service.js';

const SUPPORT_DIR = path.join(process.cwd(), 'data', 'support');
const SUPPORT_FILE = path.join(SUPPORT_DIR, 'tickets.json');

function ensureStore() {
  if (!fs.existsSync(SUPPORT_DIR)) {
    fs.mkdirSync(SUPPORT_DIR, { recursive: true });
  }
  if (!fs.existsSync(SUPPORT_FILE)) {
    fs.writeFileSync(SUPPORT_FILE, JSON.stringify({ tickets: [] }, null, 2));
  }
}

function loadStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(SUPPORT_FILE, 'utf-8');
    const data = JSON.parse(raw || '{}');
    return {
      tickets: Array.isArray(data.tickets) ? data.tickets : []
    };
  } catch (error) {
    return { tickets: [] };
  }
}

function saveStore(store) {
  ensureStore();
  fs.writeFileSync(SUPPORT_FILE, JSON.stringify({
    tickets: Array.isArray(store?.tickets) ? store.tickets : []
  }, null, 2));
}

function isSupportOperator(user) {
  const role = String(user?.role || '').toLowerCase();
  return isSuperAdmin(user) || role === 'colaborador';
}

function sortByNewest(a, b) {
  const at = new Date(a?.openedAt || 0).getTime();
  const bt = new Date(b?.openedAt || 0).getTime();
  return bt - at;
}

function canAccessTicket(user, ticket) {
  if (!user || !ticket) return false;
  if (isSupportOperator(user)) return true;
  return String(ticket.userId || '') === String(user.id || '');
}

function generateId(prefix = 'sup') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function listSupportTickets(requester) {
  const store = loadStore();
  const visible = isSupportOperator(requester)
    ? store.tickets
    : store.tickets.filter((ticket) => String(ticket.userId || '') === String(requester?.id || ''));

  return {
    success: true,
    tickets: [...visible].sort(sortByNewest)
  };
}

export function createSupportTicket({ requester, demand, occurredAt, bestContactTime }) {
  const cleanDemand = String(demand || '').trim();
  const cleanOccurredAt = String(occurredAt || '').trim();
  const cleanBestContactTime = String(bestContactTime || '').trim();

  if (!cleanDemand || !cleanOccurredAt || !cleanBestContactTime) {
    return { success: false, error: 'Campos obrigatórios: demand, occurredAt e bestContactTime' };
  }

  const now = new Date().toISOString();
  const ticket = {
    id: generateId('sup'),
    userId: requester.id,
    userName: requester.name || requester.company_name || 'Taskdunner',
    userEmail: requester.email || null,
    userCompanyName: requester.company_name || null,
    demand: cleanDemand,
    occurredAt: cleanOccurredAt,
    bestContactTime: cleanBestContactTime,
    openedAt: now,
    updatedAt: now,
    status: 'new',
    interactions: [
      {
        id: generateId('int'),
        authorType: 'taskdunner',
        authorId: requester.id,
        authorName: requester.name || 'Taskdunner',
        message: cleanDemand,
        createdAt: now
      }
    ]
  };

  const store = loadStore();
  store.tickets.unshift(ticket);
  saveStore(store);
  return { success: true, ticket };
}

export function addSupportInteraction({ requester, ticketId, message }) {
  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    return { success: false, error: 'Mensagem é obrigatória' };
  }

  const store = loadStore();
  const idx = store.tickets.findIndex((ticket) => ticket.id === ticketId);
  if (idx < 0) {
    return { success: false, error: 'Ticket não encontrado' };
  }

  const ticket = store.tickets[idx];
  if (!canAccessTicket(requester, ticket)) {
    return { success: false, error: 'Acesso negado' };
  }

  const now = new Date().toISOString();
  const operator = isSupportOperator(requester);
  ticket.interactions = Array.isArray(ticket.interactions) ? ticket.interactions : [];
  ticket.interactions.push({
    id: generateId('int'),
    authorType: operator ? 'suporte' : 'taskdunner',
    authorId: requester.id,
    authorName: requester.name || (operator ? 'Suporte Taskdun' : 'Taskdunner'),
    message: cleanMessage,
    createdAt: now
  });
  if (ticket.status === 'new' && operator) {
    ticket.status = 'in_progress';
  }
  ticket.updatedAt = now;

  store.tickets[idx] = ticket;
  saveStore(store);
  return { success: true, ticket };
}

export function updateSupportTicketStatus({ requester, ticketId, status }) {
  const allowed = ['new', 'in_progress', 'resolved'];
  if (!allowed.includes(String(status || ''))) {
    return { success: false, error: 'Status inválido' };
  }

  if (!isSupportOperator(requester)) {
    return { success: false, error: 'Apenas equipe de suporte pode alterar status' };
  }

  const store = loadStore();
  const idx = store.tickets.findIndex((ticket) => ticket.id === ticketId);
  if (idx < 0) {
    return { success: false, error: 'Ticket não encontrado' };
  }

  const ticket = store.tickets[idx];
  ticket.status = status;
  ticket.updatedAt = new Date().toISOString();

  store.tickets[idx] = ticket;
  saveStore(store);
  return { success: true, ticket };
}
