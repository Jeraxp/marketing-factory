import { API_URL } from './api';

function getAuthHeader() {
  const token = localStorage.getItem('taskdun_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
      ...(options.headers || {}),
    },
  });

  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new Error(text || `HTTP ${response.status}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

export async function requestTaskTalkActivation(message?: string) {
  return requestJson<{ success: boolean; requestId?: string; status?: string; error?: string }>(
    '/tasktalk/request',
    {
      method: 'POST',
      body: JSON.stringify({ type: 'activation', message }),
    }
  );
}

export async function requestTaskTalkChannel(payload: {
  channelType: string;
  details?: string;
}) {
  return requestJson<{ success: boolean; requestId?: string; status?: string; error?: string }>(
    '/tasktalk/request',
    {
      method: 'POST',
      body: JSON.stringify({ type: 'channel_setup', ...payload }),
    }
  );
}

