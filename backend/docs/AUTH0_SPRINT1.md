## Auth0 Sprint 1 (Base com Feature Flag)

### Objetivo
Habilitar a base de integração Auth0 sem quebrar o login local atual.

### Modos suportados no backend
- `AUTH_PROVIDER=local` (padrão): valida somente JWT interno Taskdun.
- `AUTH_PROVIDER=auth0`: valida somente JWT Auth0.
- `AUTH_PROVIDER=hybrid`: tenta JWT local e, se falhar, tenta Auth0.

### Variáveis de ambiente (backend)
```env
AUTH_PROVIDER=local
AUTH0_ISSUER_BASE_URL=
AUTH0_AUDIENCE=
AUTH0_CLAIMS_NAMESPACE=https://taskdun.com.br
AUTH0_REQUIRE_EMAIL_VERIFIED=false
```

### Variáveis de ambiente (frontend)
```env
VITE_AUTH_MODE=local
VITE_AUTH0_DOMAIN=
VITE_AUTH0_CLIENT_ID=
VITE_AUTH0_AUDIENCE=
VITE_AUTH0_SCOPE=openid profile email
VITE_AUTH0_CACHE_LOCATION=localstorage
VITE_AUTH0_USE_REFRESH_TOKENS=true
VITE_AUTH0_CLAIMS_NAMESPACE=https://taskdun.com.br
```

### Observações
- Com `local`, nada muda no fluxo atual.
- Com `auth0/hybrid`, idealmente os usuários devem existir na base Taskdun (mapeamento por email).
- Em `hybrid`, a migração pode ser feita de forma progressiva sem downtime.
- Se `AUTH0_REQUIRE_EMAIL_VERIFIED=true`, tokens Auth0 com `email_verified=false` recebem `403`.

### Deploy CLI (Auth0)
Documentação oficial:
https://auth0.com/docs/deploy-monitor/deploy-cli-tool

Fluxo recomendado:
1. Exportar tenant `dev` para YAML.
2. Versionar no repositório.
3. Promover para `prod` via pipeline controlado.
