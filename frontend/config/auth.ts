export type AuthMode = 'local' | 'auth0';

const rawMode = String(((import.meta as any)?.env?.VITE_AUTH_MODE as string | undefined) || 'local')
  .trim()
  .toLowerCase();

export const AUTH_MODE: AuthMode = rawMode === 'auth0' ? 'auth0' : 'local';
export const AUTH0_DOMAIN = String(((import.meta as any)?.env?.VITE_AUTH0_DOMAIN as string | undefined) || '').trim();
export const AUTH0_CLIENT_ID = String(((import.meta as any)?.env?.VITE_AUTH0_CLIENT_ID as string | undefined) || '').trim();
export const AUTH0_AUDIENCE = String(((import.meta as any)?.env?.VITE_AUTH0_AUDIENCE as string | undefined) || '').trim();
export const AUTH0_SCOPE = String(((import.meta as any)?.env?.VITE_AUTH0_SCOPE as string | undefined) || 'openid profile email').trim();
export const AUTH0_CACHE_LOCATION = String(((import.meta as any)?.env?.VITE_AUTH0_CACHE_LOCATION as string | undefined) || 'localstorage').trim();
export const AUTH0_USE_REFRESH_TOKENS = String(((import.meta as any)?.env?.VITE_AUTH0_USE_REFRESH_TOKENS as string | undefined) || 'true').trim() === 'true';
export const AUTH0_CLAIMS_NAMESPACE = String(((import.meta as any)?.env?.VITE_AUTH0_CLAIMS_NAMESPACE as string | undefined) || 'https://taskdun.com.br').trim();

export function isAuth0Mode() {
  return AUTH_MODE === 'auth0';
}

export function hasAuth0Config() {
  return Boolean(AUTH0_DOMAIN && AUTH0_CLIENT_ID);
}
