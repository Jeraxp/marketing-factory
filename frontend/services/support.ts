import { API_URL } from './api';

export type SupportStatus = 'new' | 'in_progress' | 'resolved';
export type SupportAuthor = 'taskdunner' | 'suporte';

export interface SupportInteraction {
  id: string;
  author: SupportAuthor;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId?: string;
  userName: string;
  demand: string;
  openedAt: string;
  occurredAt: string;
  bestContactTime: string;
  status: SupportStatus;
  interactions: SupportInteraction[];
}

interface SupportResponse<T = any> {
  success: boolean;
  error?: string;
  tickets?: T[];
  ticket?: T;
}

function normalizeTicket(raw: any): SupportTicket {
  return {
    id: raw?.id,
    userId: raw?.userId,
    userName: raw?.userName || 'Taskdunner',
    demand: raw?.demand || '',
    openedAt: raw?.openedAt || new Date().toISOString(),
    occurredAt: raw?.occurredAt || '',
    bestContactTime: raw?.bestContactTime || '',
    status: (raw?.status || 'new') as SupportStatus,
    interactions: Array.isArray(raw?.interactions)
      ? raw.interactions.map((i: any) => ({
        id: i?.id,
        author: (i?.authorType || i?.author || 'taskdunner') as SupportAuthor,
        message: i?.message || '',
        createdAt: i?.createdAt || new Date().toISOString()
      }))
      : []
  };
}

async function requestSupport<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}/support${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  return data as T;
}

export async function listSupportTickets(token: string): Promise<SupportResponse<SupportTicket>> {
  const data = await requestSupport<SupportResponse<any>>('/tickets', token, { method: 'GET' });
  return {
    ...data,
    tickets: Array.isArray(data.tickets) ? data.tickets.map(normalizeTicket) : []
  };
}

export async function createSupportTicket(
  token: string,
  payload: { demand: string; occurredAt: string; bestContactTime: string }
): Promise<SupportResponse<SupportTicket>> {
  const data = await requestSupport<SupportResponse<any>>('/tickets', token, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return {
    ...data,
    ticket: data.ticket ? normalizeTicket(data.ticket) : undefined
  };
}

export async function addSupportInteraction(
  token: string,
  ticketId: string,
  message: string
): Promise<SupportResponse<SupportTicket>> {
  const data = await requestSupport<SupportResponse<any>>(`/tickets/${ticketId}/interactions`, token, {
    method: 'POST',
    body: JSON.stringify({ message })
  });
  return {
    ...data,
    ticket: data.ticket ? normalizeTicket(data.ticket) : undefined
  };
}

export async function updateSupportTicketStatus(
  token: string,
  ticketId: string,
  status: SupportStatus
): Promise<SupportResponse<SupportTicket>> {
  const data = await requestSupport<SupportResponse<any>>(`/tickets/${ticketId}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
  return {
    ...data,
    ticket: data.ticket ? normalizeTicket(data.ticket) : undefined
  };
}
