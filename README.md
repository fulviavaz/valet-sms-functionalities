# Valet SMS

Sistema completo de **valet (manobrista) com solicitação e pagamento por SMS**, construído em **Next.js 16 + Supabase (PostgreSQL) + Prisma + shadcn/ui (Base UI)**.

O cliente recebe um **link temporário por SMS** (sem app, sem cadastro) para
solicitar o veículo, acompanhar o status em tempo real e pagar com gorjeta.

## Funcionalidades

- **5 níveis de acesso** com permissões e painéis distintos:
  - **Admin Master** — visão global e gestão de estabelecimentos.
  - **Admin Estabelecimento** — operação em tempo real, manobristas, preços e relatórios.
  - **Usuário Financeiro** — receitas, gorjetas e formas de pagamento.
  - **Supervisor** — operação ao vivo e ranking de performance da equipe.
  - **Manobrista** — app mobile: check-in de veículos, solicitações ativas e métricas.
- **Fluxo do Cliente por SMS** — link único, status em tempo real, pagamento + gorjeta.
- **Tempo real** via atualização automática (polling) nos painéis.
- **Banco de dados real** (Supabase/PostgreSQL) com dados de demonstração.

## Contas de demonstração

Senha para todas: `123456`

| Papel                  | E-mail                  |
| ---------------------- | ----------------------- |
| Admin Master           | `master@valet.com`      |
| Admin Estabelecimento  | `admin@valet.com`       |
| Usuário Financeiro     | `financeiro@valet.com`  |
| Supervisor             | `supervisor@valet.com`  |
| Manobrista             | `manobrista@valet.com`  |

## Rodando localmente

1. Instale as dependências:

```bash
npm install
```

2. Configure o arquivo `.env` (veja a seção abaixo).

3. Aplique o schema no banco e rode o seed:

```bash
npx prisma migrate deploy
npm run db:seed
```

4. Inicie o servidor:

```bash
npm run dev
```

Acesse `http://localhost:3000` (ou a porta indicada no terminal).

## Variáveis de ambiente (`.env`)

```env
# Supabase (PostgreSQL)
DATABASE_URL="postgresql://postgres.<ref>:<senha>@aws-1-<regiao>.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<ref>:<senha>@aws-1-<regiao>.pooler.supabase.com:5432/postgres"

# Sessão (JWT) — troque por um valor aleatório forte em produção
AUTH_SECRET="uma-chave-secreta-bem-grande"

# SMS: "demo" (registra o link sem custo) ou "twilio"
SMS_PROVIDER="demo"
TWILIO_ACCOUNT_SID=""
TWILIO_AUTH_TOKEN=""
TWILIO_FROM_NUMBER=""

# URL pública (usada para montar o link enviado por SMS)
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

> `DATABASE_URL` usa o **pooler** (porta 6543, com `pgbouncer=true`) e `DIRECT_URL`
> usa a conexão de sessão (porta 5432), exigida pelas migrações do Prisma.

## SMS

- No modo **`demo`** (padrão), os SMS **não são enviados** — o link é registrado
  na tabela `SmsLog`, exibido via toast ao fazer o check-in e impresso no console
  do servidor. Ideal para demonstração, sem custo.
- Para enviar SMS reais, crie uma conta no **Twilio**, defina `SMS_PROVIDER=twilio`
  e preencha `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` e `TWILIO_FROM_NUMBER`.

## Deploy no Vercel

1. Suba o projeto para o GitHub.
2. No [Vercel](https://vercel.com), importe o repositório.
3. Em **Settings → Environment Variables**, adicione todas as variáveis do `.env`
   (incluindo `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`).
4. Defina `NEXT_PUBLIC_APP_URL` com a URL do seu deploy (ex.:
   `https://valet-sms.vercel.app`), para os links de SMS apontarem corretamente.
5. O build já roda `prisma generate` automaticamente (script `build`).
6. As migrações são aplicadas com `npx prisma migrate deploy` (rode uma vez,
   localmente ou via integração GitHub do Supabase).

## Logo

A marca é renderizada via SVG em `src/components/logo.tsx` e `public/logo.svg`.
Para usar a arte original, coloque o arquivo em `public/logo.jpeg` e troque o
`<svg>` por `<Image src="/logo.jpeg" ... />` no componente `Logo`.

## Stack

- **Next.js 16** (App Router, Server Actions, Proxy/Middleware)
- **React 19** + **TypeScript**
- **Supabase** (PostgreSQL) + **Prisma 6**
- **shadcn/ui** (Base UI) + **Tailwind CSS v4**
- **jose** (JWT em cookie httpOnly) + **bcryptjs**
- **Recharts** (gráficos)

## Modelo de dados (resumo)

- **Establishment** — estabelecimento (preço base, status).
- **User** — usuários com papel (`role`) e vínculo a um estabelecimento.
- **ServiceRequest** — o "ticket" do valet: veículo, cliente, status, token de
  acesso do cliente, valores e linha do tempo.
- **SmsLog** — registro dos SMS (links enviados).

Estados de uma solicitação: `PARKED → REQUESTED → RETRIEVING → READY → DELIVERED`
(ou `CANCELLED`).
