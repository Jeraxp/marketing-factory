import { API_URL } from './api';

export type LeadStatus = 'new' | 'in_progress' | 'registered' | 'lost';
export type LeadAuthor = 'lead' | 'taila' | 'operator';

export interface LeadInteraction {
  id: string;
  author: LeadAuthor;
  message: string;
  createdAt: string;
}

export interface TaskLead {
  id: string;
  name: string;
  whatsapp: string;
  email?: string | null;
  status: LeadStatus;
  openedAt: string;
  updatedAt: string;
  interactions: LeadInteraction[];
}

interface LeadsResponse<T = any> {
  success: boolean;
  error?: string;
  leads?: T[];
  lead?: T;
}

function normalizeLead(raw: any): TaskLead {
  return {
    id: String(raw?.id || ''),
    name: String(raw?.name || 'Lead'),
    whatsapp: String(raw?.whatsapp || ''),
    email: raw?.email ? String(raw.email) : null,
    status: (raw?.status || 'new') as LeadStatus,
    openedAt: raw?.openedAt || raw?.createdAt || new Date().toISOString(),
    updatedAt: raw?.updatedAt || raw?.openedAt || new Date().toISOString(),
    interactions: Array.isArray(raw?.interactions)
      ? raw.interactions.map((i: any) => ({
        id: String(i?.id || ''),
        author: String(i?.authorType || i?.author || 'lead') as LeadAuthor,
        message: String(i?.message || ''),
        createdAt: i?.createdAt || new Date().toISOString()
      }))
      : []
  };
}

async function requestLeads<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}/leads${path}`, {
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

export async function listTaskLeads(token: string): Promise<LeadsResponse<TaskLead>> {
  const data = await requestLeads<LeadsResponse<any>>('', token, { method: 'GET' });
  return {
    ...data,
    leads: Array.isArray(data.leads) ? data.leads.map(normalizeLead) : []
  };
}

export async function updateTaskLeadStatus(
  token: string,
  leadId: string,
  status: LeadStatus
): Promise<LeadsResponse<TaskLead>> {
  const data = await requestLeads<LeadsResponse<any>>(`/${leadId}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
  return {
    ...data,
    lead: data.lead ? normalizeLead(data.lead) : undefined
  };
}

export async function addTaskLeadInteraction(
  token: string,
  leadId: string,
  message: string
): Promise<LeadsResponse<TaskLead>> {
  const data = await requestLeads<LeadsResponse<any>>(`/${leadId}/interactions`, token, {
    method: 'POST',
    body: JSON.stringify({ message })
  });
  return {
    ...data,
    lead: data.lead ? normalizeLead(data.lead) : undefined
  };
}
