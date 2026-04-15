# Task Talk (Chatwoot) — Playbook de Provisionamento (MVP)

Este playbook descreve o fluxo **managed** (manual assistido) para ativar o Task Talk para uma agência (N2).

## 1) Pré-requisitos do cliente (Agência)
- E-mail(s) dos agentes que usarão o Chatwoot.
- Canais desejados (WhatsApp, Instagram, Facebook, Email, Website).
- Credenciais/API de cada canal (ex.: WhatsApp Business API, Meta App).

## 2) Criar Account no Chatwoot (Super Admin)
1. Acesse `https://tasktalk.taskdun.com.br` (Super Admin Console).
2. Crie uma **Account** com o nome da agência.
3. Adicione os agentes (e-mails) com permissão adequada.

## 3) Criar Inboxes (Canais)
Para cada canal solicitado:
- **Website**: criar Inbox Website (gera snippet).
- **WhatsApp**: configurar credenciais do provedor ou integração oficial.
- **Instagram/Facebook**: conectar conta via Meta.
- **Email**: configurar SMTP/IMAP conforme documentação.

## 4) Entregar informações ao cliente
Enviar para a agência:
- Link de acesso ao Chatwoot.
- Lista de canais ativos.
- Checklist de pendências (credenciais, verificação, etc.).

## 5) Atualizar status no Taskdun
Após provisionar:
- Marcar `tasktalk_status=active` no usuário da agência.
- Registrar `tasktalk_account_id` (id da Account no Chatwoot).

## Checklist rápido
- [ ] Account criada
- [ ] Agentes convidados
- [ ] Inbox Website criada (se aplicável)
- [ ] Canal WhatsApp configurado (se aplicável)
- [ ] Canal Instagram/Facebook configurado (se aplicável)
- [ ] Email configurado (se aplicável)
- [ ] Status atualizado no Taskdun

