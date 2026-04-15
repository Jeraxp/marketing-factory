export const API_URL =
  ((import.meta as any)?.env?.VITE_API_URL as string | undefined) ||
  (window.location.hostname === 'localhost' ? 'http://localhost:3000/api' : 'https://api.taskdun.com.br/api');

function getAuthHeader() {
    const token = localStorage.getItem('taskdun_token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...getAuthHeader(),
            ...(options.headers || {})
        }
    });

    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status} ${response.statusText}${text ? ` - ${text}` : ''}`);
    }

    return response.json() as Promise<T>;
}

export const fetchProjectData = async () => {
    try {
        // Fetch PENSE
        // Note: Currently hardcoded to fetch the default or specific mock files from backend
        // We need an endpoint that returns the "latest" or "specific" project.
        // For MVP, we might want to list available files or get a specific one.

        // Let's assume we want to list available simbioses first
        return await requestJson<any>('/simbiose/list');
    } catch (error) {
        console.error('Error fetching project data', error);
        throw error;
    }
};

export const fetchPense = async (filename: string) => {
    return await requestJson<any>(`/files/${filename}`);
};

export const fetchTvid = async (filename: string) => {
    return await requestJson<any>(`/files/${filename}`);
};

export const orchestrateAlcateia = async (taskMapping: any) => {
    return await requestJson<any>('/alcateia/generate-complete', {
        method: 'POST',
        body: JSON.stringify({ taskMapping })
    });
};

export const listClients = async () => {
    return await requestJson<any>('/storage/clients');
};

export const createClient = async (clientData: any) => {
    return await requestJson<any>('/storage/clients', {
        method: 'POST',
        body: JSON.stringify(clientData)
    });
};

export const updateClient = async (clientId: string, updates: any) => {
    return await requestJson<any>(`/storage/clients/${clientId}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
    });
};

export const getClient = async (clientId: string) => {
    return await requestJson<any>(`/storage/clients/${clientId}`);
};

export const getMetaConnection = async (clientId: string) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/connection`);
};

export const connectMetaClient = async (
    clientId: string,
    payload: {
        accessToken: string;
        adAccountId?: string;
        businessId?: string;
        pixelId?: string;
        appId?: string;
        systemUserId?: string;
    }
) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/connect`, {
        method: 'POST',
        body: JSON.stringify(payload)
    });
};

export const listMetaAdAccounts = async (clientId: string, limit = 25) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/adaccounts?limit=${limit}`);
};

export const previewMetaLaunch = async (clientId: string, payload: Record<string, unknown>) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/launch/preview`, {
        method: 'POST',
        body: JSON.stringify(payload)
    });
};

export const launchMetaCampaign = async (clientId: string, payload: Record<string, unknown>) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/launch`, {
        method: 'POST',
        body: JSON.stringify(payload)
    });
};

export const syncMetaInsights = async (clientId: string, payload: Record<string, unknown> = {}) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/insights/sync`, {
        method: 'POST',
        body: JSON.stringify(payload)
    });
};

export const getMetaAnalystReport = async (clientId: string, query: Record<string, string | number | undefined> = {}) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            params.set(key, String(value));
        }
    });
    const queryString = params.toString();
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/analyst/report${queryString ? `?${queryString}` : ''}`);
};

export const getMetaAnalystSummary = async (clientId: string, query: Record<string, string | number | undefined> = {}) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            params.set(key, String(value));
        }
    });
    const queryString = params.toString();
    return await requestJson<any>(`/meta/clients/${normalizedClientId}/analyst/summary${queryString ? `?${queryString}` : ''}`);
};

export const getTypebotThemeConfig = async (typebotId: string, clientId?: string | null) => {
    const normalizedTypebotId = encodeURIComponent(String(typebotId || '').trim());
    const normalizedClientId = String(clientId || '').trim();
    const query = normalizedClientId ? `?clientId=${encodeURIComponent(normalizedClientId)}` : '';
    return await requestJson<any>(`/typebot/theme/${normalizedTypebotId}${query}`);
};

export const updateTypebotThemeConfig = async (
    typebotId: string,
    payload: { theme?: Record<string, unknown>; avatar?: Record<string, unknown> },
    clientId?: string | null
) => {
    const normalizedTypebotId = encodeURIComponent(String(typebotId || '').trim());
    const body = {
        ...(payload || {}),
        ...(clientId ? { clientId: String(clientId).trim() } : {})
    };
    return await requestJson<any>(`/typebot/theme/${normalizedTypebotId}`, {
        method: 'PUT',
        body: JSON.stringify(body)
    });
};

export const uploadClientTypebotAvatar = async (clientId: string, dataBase64: string, filename?: string) => {
    const normalizedClientId = encodeURIComponent(String(clientId || '').trim());
    return await requestJson<any>(`/storage/clients/${normalizedClientId}/typebot-avatar`, {
        method: 'POST',
        body: JSON.stringify({
            dataBase64,
            filename: filename || 'avatar'
        })
    });
};

export const getTaskPageLatestMeta = async (clientSegment: string) => {
    const normalized = encodeURIComponent(String(clientSegment || '').trim());
    return await requestJson<any>(`/pages/${normalized}/latest-meta`);
};

export const resolveTaskPageDomain = async (domain: string) => {
    const normalized = encodeURIComponent(String(domain || '').trim());
    return await requestJson<any>(`/pages/_domain/resolve?domain=${normalized}`);
};
