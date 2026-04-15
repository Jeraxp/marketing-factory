# Taskdun Mail Setup (VM)

Este runbook descreve a configuração do servidor de e-mail próprio na VM da Taskdun.

## 1) Stack

Arquivos:
- `docker-compose.mail.yml`
- `mailserver.env` (copiado de `mailserver.env.fillme`)

Subida:

```bash
cd /opt/taskdun_mvp/deploy
cp mailserver.env.fillme mailserver.env
docker compose -f docker-compose.mail.yml up -d
```

Portas expostas:
- `25` SMTP (MTA)
- `465` SMTPS
- `587` Submission
- `993` IMAPS

## 1.1) Webmail (Roundcube)

O acesso web às caixas pode ser feito por:
- `https://webmail.taskdun.com.br`

Pré-requisito DNS:
- `A` `webmail.taskdun.com.br` -> `46.62.190.174`
- `AAAA` `webmail.taskdun.com.br` -> `2a01:4f9:3090:1e09::2`

Subida:

```bash
cd /opt/taskdun_mvp/deploy
docker compose up -d roundcube caddy
```

## 2) Contas iniciais

Exemplo:

```bash
docker exec taskdun-mailserver-1 setup email add postmaster@taskdun.com.br 'SENHA_FORTE'
docker exec taskdun-mailserver-1 setup email add noreply@taskdun.com.br 'SENHA_FORTE'
docker exec taskdun-mailserver-1 setup email add contato@taskdun.com.br 'SENHA_FORTE'
docker exec taskdun-mailserver-1 setup config dkim
docker exec taskdun-mailserver-1 setup email list
```

## 3) DNS obrigatório

### Host mail
- `A` `mail.taskdun.com.br` -> `46.62.190.174`
- `AAAA` `mail.taskdun.com.br` -> `2a01:4f9:3090:1e09::2`

### MX
- `MX` `@` prioridade `10` -> `mail.taskdun.com.br.`

### SPF (substituir o atual com `+all`)
- `TXT` `@`:
`v=spf1 mx a:mail.taskdun.com.br ip4:46.62.190.174 ip6:2a01:4f9:3090:1e09::2 ~all`

### DKIM
Gerar no servidor:

```bash
docker exec taskdun-mailserver-1 setup config dkim
```

Publicar o valor em:
- `TXT` `mail._domainkey`
- valor conforme `mailserver/config/opendkim/keys/taskdun.com.br/mail.txt`

### DMARC
- `TXT` `_dmarc`
- valor inicial recomendado:
`v=DMARC1; p=quarantine; rua=mailto:postmaster@taskdun.com.br; ruf=mailto:postmaster@taskdun.com.br; fo=1; adkim=s; aspf=s; pct=100`

## 4) PTR / rDNS (crítico para entrega)

No painel Hetzner (Robot/IPs), configurar reverse DNS:
- IPv4 `46.62.190.174` -> `mail.taskdun.com.br`
- IPv6 `2a01:4f9:3090:1e09::2` -> `mail.taskdun.com.br`

## 5) Sanidade

```bash
docker ps | grep taskdun-mailserver-1
ss -tulpen | grep -E ':25 |:465 |:587 |:993 '
```

Teste externo:

```bash
openssl s_client -starttls smtp -connect mail.taskdun.com.br:587 -servername mail.taskdun.com.br
```

## 6) Observação de produção

Se a saída SMTP porta `25` estiver bloqueada pelo provedor/rede, usar relayhost SMTP (porta `587`) até a liberação.
