# Valet Link — Next.js (Vercel-ready)

Aplicação completa de valet inteligente (frontend + backend) em **Next.js 15** (App Router) com **TypeScript**, pronta para deploy gratuito na **Vercel**.

> Esta é a versão Next.js do projeto original (Angular 19 + Go/Gin). Mantém a mesma identidade visual (Poppins · #508CA4) e replica todas as APIs do backend Go em **API Routes** serverless.

## Sumário
- [Stack](#stack)
- [Funcionalidades](#funcionalidades)
- [Setup local](#setup-local)
- [Deploy na Vercel](#deploy-na-vercel)
- [Banco de dados](#banco-de-dados)
- [Integrações externas](#integrações-externas)
- [Real-time (Pusher)](#real-time-pusher)
- [Credenciais de demo](#credenciais-de-demo)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Modo Demo](#modo-demo)
- [Rotas / API](#rotas--api)

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | Next.js 15 · React 19 · TypeScript · SCSS |
| Backend (API) | Next.js API Routes (Node.js runtime) |
| Banco | PostgreSQL (Vercel Postgres / Neon) via `pg` |
| Auth | JWT custom (access + refresh) com `jose` |
| Hashing | `bcryptjs` |
| Realtime | Pusher Channels (free tier) |
| SMS | Zenvia API v2 |
| Pagamentos | Pagar.me API v5 (PIX + cartão) |
| Hospedagem | Vercel (serverless functions) |

## Funcionalidades

- 🚗 **Intake de veículo** pelo manobrista com geração de link único + SMS
- 🔗 **Página do cliente** (`/client/[token]`) com tracking em tempo real, pagamento PIX/cartão e validade do link
- 📲 **PWA do manobrista** (`/valet-mobile`) com check-in rápido, fila de solicitações e gestão de turno
- 🏢 **Backoffice de estabelecimento** com overview, solicitações, precificação, equipe, repasses, pagamentos offline e relatórios
- 👑 **Admin Master** com visão da rede, gestão de estabelecimentos, aprovação de repasses, campanhas de marketing, monitoramento de preços e liquidações
- 🔐 **RBAC granular** com `establishment_admin`, `financial`, `manager`, `supervisor`, `valet`, `attendant`
- 🌗 **Tema claro/escuro** persistido em `localStorage`
- 🎯 **Modo Demo** completo (clique em qualquer perfil rápido no login) que roda 100% no browser sem precisar de backend/DB

## Setup local

### Requisitos
- Node.js 20+
- PostgreSQL 15+ (ou Vercel Postgres remoto)

### Instalação

```bash
cd valet-link-next
npm install
cp .env.example .env.local
# preencha pelo menos POSTGRES_URL e JWT_*

npm run db:migrate     # aplica schema (db/schema.sql)
npm run db:seed        # popula dados de demo
npm run dev            # http://localhost:3000
```

## Deploy na Vercel

1. **Crie o projeto na Vercel** e importe este diretório (`valet-link-next/`) como Root Directory.
2. **Adicione um Vercel Postgres** (Dashboard → Storage → Create → Postgres). Isso provisiona automaticamente as variáveis `POSTGRES_URL` e `POSTGRES_URL_NON_POOLING`.
3. **Configure as variáveis de ambiente** (Dashboard → Settings → Environment Variables):

   | Variável | Obrigatória? | Descrição |
   |----------|--------------|-----------|
   | `POSTGRES_URL` | ✅ | Auto (provida pelo Vercel Postgres) |
   | `POSTGRES_URL_NON_POOLING` | ✅ | Auto |
   | `JWT_ACCESS_SECRET` | ✅ | `openssl rand -base64 48` |
   | `JWT_REFRESH_SECRET` | ✅ | `openssl rand -base64 48` |
   | `NEXT_PUBLIC_APP_URL` | ✅ | URL pública (ex: `https://valetlink.vercel.app`) |
   | `SMS_API_KEY` | opcional | Token Zenvia (se vazio, vira log-only) |
   | `SMS_SENDER` | opcional | Nome remetente |
   | `PAGARME_API_KEY` | opcional | Secret Pagar.me (se vazio, modo demo) |
   | `PAGARME_PUBLIC_KEY` | opcional | Public key Pagar.me |
   | `NEXT_PUBLIC_PAGARME_PUBLIC_KEY` | opcional | Mesmo valor da pública (exposto p/ tokenização) |
   | `PAGARME_WEBHOOK_SECRET` | opcional | Para validar webhooks |
   | `PUSHER_APP_ID` / `PUSHER_KEY` / `PUSHER_SECRET` / `PUSHER_CLUSTER` | opcional | Realtime |
   | `NEXT_PUBLIC_PUSHER_KEY` / `NEXT_PUBLIC_PUSHER_CLUSTER` | opcional | Realtime no browser |

4. **Deploy**: a Vercel detecta o Next.js automaticamente. O `vercel.json` já configura `maxDuration: 30s` para as serverless functions.
5. **Aplicar schema no banco**: após o primeiro deploy, rode em local apontando para o banco remoto:
   ```bash
   POSTGRES_URL_NON_POOLING="<sua URL>" npm run db:migrate
   POSTGRES_URL_NON_POOLING="<sua URL>" npm run db:seed
   ```
6. **Configure o webhook Pagar.me** apontando para `https://<seu-app>/api/webhooks/payment`.

## Banco de dados

O schema completo está em [`db/schema.sql`](./db/schema.sql) e cria as tabelas:
- `users`, `refresh_tokens`
- `establishments`, `establishment_config`, `operating_hours`, `team_members`
- `vehicles`, `valet_requests`, `sms_links`
- `payments`, `offline_payments`
- `pricing_rules`, `pricing_time_ranges`, `special_dates`
- `transfer_requests`, `sms_templates`, `marketing_campaigns`, `audit_logs`

> Todas as migrações são **idempotentes** (`CREATE TABLE IF NOT EXISTS`, `DO $$ ... EXCEPTION WHEN duplicate_object` para `CREATE TYPE`).

## Integrações externas

### Zenvia (SMS)
Modo log-only por padrão. Quando `SMS_API_KEY` está configurada, envia SMS reais. Endpoint: `https://api.zenvia.com/v2/channels/sms/messages`.

### Pagar.me (pagamentos)
- **Sem chave**: respostas demo (PIX falso, cartão simulado).
- **Com chave**: cria orders reais (PIX QR Code, cartão com tokenização client-side).
- O webhook em `/api/webhooks/payment` valida assinatura HMAC com `PAGARME_WEBHOOK_SECRET`.

## Real-time (Pusher)

Como **Vercel não suporta WebSockets nativos** em serverless functions, usamos **Pusher Channels** (free: 200k messages/dia, 100 conexões simultâneas).

- Sem keys → tudo funciona em fallback de **polling** (2s/30s).
- Com keys → eventos `REQUEST_CREATED`, `STATUS_UPDATED`, `PAYMENT_CONFIRMED` chegam em tempo real ao client.

Canais:
- `est-<establishment_id>` (broadcast por estabelecimento)
- `req-<request_id>` (broadcast por solicitação)

## Credenciais de demo

> Disponíveis após `npm run db:seed`. Em **Modo Demo** (clique nos quick-login do `/auth/login`) funcionam sem backend.

| Perfil | Email | Senha |
|--------|-------|-------|
| Admin Master | `admin@valetlink.com` | `admin123` |
| Estabelecimento | `gestor@valetlink.com` | `gestor123` |
| Manobrista | `valet@valetlink.com` | `valet123` |
| Cliente | qualquer link `/client/<token>` | — |

## Estrutura de pastas

```
valet-link-next/
├─ app/
│  ├─ (auth)
│  │  └─ auth/login/         # login com quick-login
│  ├─ intake/                # registro pelo manobrista (link único)
│  ├─ client/[token]/        # tracking + pagamento (público)
│  ├─ valet-mobile/          # PWA manobrista
│  ├─ backoffice/            # painel do estabelecimento
│  │  ├─ overview/  requests/  pricing/  team/
│  │  ├─ transfers/  offline-payments/  reports/
│  ├─ admin/                 # painel admin master
│  │  ├─ overview/  establishments/  transfers/
│  │  ├─ marketing/  pricing/  settlements/
│  └─ api/                   # 100% das rotas backend (substituindo o Go)
│     ├─ v1/auth/            # login / logout / refresh / me
│     ├─ v1/intake/          # criação de solicitação + SMS
│     ├─ v1/requests/        # listagem + update status
│     ├─ v1/client/[token]/  # sessão pública do cliente
│     ├─ v1/offline-payments/
│     ├─ v1/transfers/       # repasses
│     ├─ v1/admin/           # rotas master (establishments, transfers, network)
│     ├─ v1/overview/        # KPIs do estabelecimento
│     ├─ v1/config/payment/  # public key Pagar.me
│     ├─ v1/config/realtime/ # config Pusher pública
│     └─ webhooks/payment/   # webhook Pagar.me
├─ lib/
│  ├─ auth.ts                # JWT + bcrypt + helpers requireAuth/requireRole
│  ├─ db.ts                  # cliente pg + transações
│  ├─ types.ts               # tipos compartilhados
│  ├─ services/              # zenvia, pagarme, pusher
│  └─ client/                # api-client, contexts, demo-store, use-realtime
├─ db/
│  └─ schema.sql             # schema completo idempotente
├─ scripts/
│  ├─ migrate.ts             # aplica schema
│  └─ seed.ts                # popula demo data
├─ styles/                   # SCSS global (tokens, typography, components)
├─ next.config.ts
├─ vercel.json
└─ package.json
```

## Modo Demo

Ao clicar em qualquer perfil rápido no `/auth/login`, o app:
1. Marca `localStorage.vl_demo_mode = "true"`
2. Cria um usuário falso no `AuthContext`
3. Todas as chamadas em `api-client.ts` viram operações em memória (`demo-store.ts`)
4. Realtime simulado via polling a cada 2s

Isso permite **demonstrar o sistema sem backend nem DB**, ideal para previews na Vercel ou apresentações.

## Rotas / API

### Públicas
- `GET  /api/health`
- `GET  /api/v1/client/[token]`
- `POST /api/v1/client/[id]/request-delivery`
- `POST /api/v1/client/[id]/pay`
- `GET  /api/v1/config/payment`
- `GET  /api/v1/config/realtime`
- `POST /api/webhooks/payment` (assinatura HMAC)

### Autenticadas (Bearer JWT)
- `POST /api/v1/auth/login` · `POST /api/v1/auth/logout` · `POST /api/v1/auth/refresh` · `GET /api/v1/auth/me`
- `POST /api/v1/intake` (valet/establishment_admin)
- `GET  /api/v1/requests` · `PUT /api/v1/requests/[id]/status`
- `GET  /api/v1/offline-payments` · `POST /api/v1/offline-payments`
- `GET  /api/v1/transfers` · `POST /api/v1/transfers`
- `GET  /api/v1/overview`

### Admin Master
- `GET/POST /api/v1/admin/establishments`
- `GET/PUT /api/v1/admin/establishments/[id]`
- `PUT /api/v1/admin/establishments/[id]/status`
- `GET /api/v1/admin/network/overview`
- `GET /api/v1/admin/transfers`
- `PUT /api/v1/admin/transfers/[id]/approve|reject|paid`

---

## Próximos passos sugeridos

- [ ] Configurar **GitHub Actions** para CI/CD (Vercel já faz preview por push automaticamente)
- [ ] Adicionar testes E2E com **Playwright**
- [ ] Implementar **Edge Middleware** para rate-limiting
- [ ] Configurar **Vercel Cron** para limpeza de refresh_tokens expirados
- [ ] PWA manifest + service worker para o app do manobrista

---

Feito com ♥ usando Next.js 15 · Vercel · Pusher · Pagar.me · Zenvia
