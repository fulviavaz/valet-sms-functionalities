# Credenciais de Demonstração

Para usar em ambiente local após `npm run db:seed`, ou em modo demo no frontend.

## Logins

| Perfil | Email | Senha | Permissões |
|--------|-------|-------|-----------|
| 👑 **Admin Master** | `admin@valetlink.com` | `admin123` | Gerencia toda a rede |
| 🏢 **Gestor Estabelecimento** | `gestor@valetlink.com` | `gestor123` | Backoffice completo do estabelecimento |
| 💰 **Financeiro** | `financeiro@valetlink.com` | `fin123` | Repasses, pag. offline, relatórios |
| 👔 **Supervisor** | `supervisor@valetlink.com` | `supervisor123` | Solicitações, equipe, relatórios |
| 🚗 **Manobrista** | `valet@valetlink.com` | `valet123` | Check-in, fila de solicitações |
| 👥 **Atendente** | `atendente@valetlink.com` | `atend123` | Visualização |

## Modo Demo (sem backend)

Na tela de login (`/auth/login`), clique em qualquer card de perfil rápido. O sistema:

1. Marca `localStorage.vl_demo_mode = "true"`
2. Não bate na API — usa dados em memória/localStorage
3. Permite operações completas (check-in, mudança de status, pagamento simulado)

Para sair do modo demo: faça logout (limpa o `localStorage`).

## Cliente (fluxo SMS)

O fluxo do cliente é via link único enviado por SMS após o intake.

Em modo demo, qualquer token iniciando com `tk-` ou o valor literal `demo` mostra a tela do cliente:
- `http://localhost:3000/client/demo` → cliente em estado "estacionado"

Após clicar "Solicitar veículo" no demo, o link vai para a tela de pagamento (PIX/cartão simulados).

## Estabelecimento padrão

```
ID:          est-central-plaza-001
Nome:        Estacionamento Central Plaza
Cidade:      São Paulo / SP
Comissão:    10%
Status:      Ativo
```

## Webhooks de teste (Pagar.me)

Para testar o webhook localmente, use `ngrok` ou similar:

```bash
ngrok http 3000
# copie a URL pública e configure no painel da Pagar.me:
# https://<seu-ngrok>.ngrok.io/api/webhooks/payment
```

Headers esperados:
- `x-hub-signature: sha256=<hmac>`

Onde `<hmac>` é `HMAC_SHA256(body, PAGARME_WEBHOOK_SECRET)`.

## Variáveis críticas

Antes de subir para produção, **rotacione**:
- `JWT_ACCESS_SECRET` (gere com `openssl rand -base64 48`)
- `JWT_REFRESH_SECRET` (gere com `openssl rand -base64 48`)
- Senhas dos usuários de seed (atualmente em hash bcrypt)

```sql
-- Para alterar uma senha em produção:
UPDATE users SET password_hash = '<novo hash bcrypt>' WHERE email = 'admin@valetlink.com';
```

Gere um hash bcrypt em Node:
```js
const bcrypt = require('bcryptjs');
console.log(bcrypt.hashSync('nova-senha', 10));
```
