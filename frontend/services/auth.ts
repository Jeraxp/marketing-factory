import { API_URL } from './api';

export interface User {
    id: string;
    email: string;
    name: string;
    role: string;
    company_name?: string;
    cpf_cnpj?: string;
    phone?: string;
    task_coins: number;
    plan: string;
}

export interface AuthResponse {
    success: boolean;
    user: User;
    token?: string;
    error?: string;
}

export interface RegisterPayload {
    name: string;
    email: string;
    password: string;
    company_name: string;
    cpf_cnpj?: string;
    phone?: string;
    role?: string;
    terms_accepted?: boolean;
    terms_version?: string;
}

async function requestAuth<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_URL}/auth${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });

    const data = await response.json();
    return data as T;
}

export const login = async (email: string, password: string): Promise<AuthResponse> => {
    return await requestAuth<AuthResponse>('/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
    });
};

export const register = async (userData: RegisterPayload): Promise<AuthResponse> => {
    return await requestAuth<AuthResponse>('/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    });
};

export const adminCreateUser = async (
    userData: { name: string, email: string, password: string, company_name: string, cpf_cnpj?: string, phone?: string, role: string },
    token: string
): Promise<AuthResponse> => {
    return await requestAuth<AuthResponse>('/admin/create-user', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(userData)
    });
};

export const adminUpdateUser = async (
    userId: string,
    userData: { name?: string; email?: string; phone?: string; cpf_cnpj?: string; company_name?: string },
    token: string
): Promise<any> => {
    return await requestAuth<any>(`/admin/users/${userId}`, {
        method: 'PUT',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(userData)
    });
};

export const adminResetUserPassword = async (
    userId: string,
    token: string,
    newPassword?: string
): Promise<any> => {
    return await requestAuth<any>(`/admin/users/${userId}/reset-password`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newPassword ? { newPassword } : {})
    });
};

export const adminDeleteUser = async (
    userId: string,
    token: string
): Promise<any> => {
    return await requestAuth<any>(`/admin/users/${userId}`, {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
};

export const adminImpersonate = async (userId: string, token: string): Promise<any> => {
    return await requestAuth<any>('/admin/impersonate', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ userId })
    });
};

// ... (existing functions)

export const getMe = async (token: string): Promise<AuthResponse> => {
    return await requestAuth<AuthResponse>('/me', {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
};

export const updateMe = async (
    data: {
        name?: string;
        email?: string;
        phone?: string;
        company_name?: string;
        current_password?: string;
        new_password?: string;
    },
    token: string
): Promise<AuthResponse> => {
    return await requestAuth<AuthResponse>('/me', {
        method: 'PUT',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(data)
    });
};

export const createClientAccess = async (data: { clientId: string, clientName: string, email: string, password: string }, token: string): Promise<AuthResponse> => {
    return await requestAuth<AuthResponse>('/create-client-access', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(data)
    });
};
