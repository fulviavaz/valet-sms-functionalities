export const Role = {
  ADMIN_MASTER: "ADMIN_MASTER",
  ADMIN_ESTABELECIMENTO: "ADMIN_ESTABELECIMENTO",
  FINANCEIRO: "FINANCEIRO",
  GERENTE: "GERENTE",
  SUPERVISOR: "SUPERVISOR",
  MANOBRISTA: "MANOBRISTA",
  ATENDENTE: "ATENDENTE",
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ROLE_LABELS: Record<string, string> = {
  ADMIN_MASTER: "Admin Master",
  ADMIN_ESTABELECIMENTO: "Admin Estabelecimento",
  FINANCEIRO: "Usuário Financeiro",
  GERENTE: "Gerente",
  SUPERVISOR: "Supervisor",
  MANOBRISTA: "Manobrista",
  ATENDENTE: "Atendente",
};

// Rota inicial após login, por papel
export const ROLE_HOME: Record<string, string> = {
  ADMIN_MASTER: "/master",
  ADMIN_ESTABELECIMENTO: "/painel",
  FINANCEIRO: "/financeiro",
  GERENTE: "/painel",
  SUPERVISOR: "/supervisor",
  MANOBRISTA: "/manobrista",
  ATENDENTE: "/painel",
};

export const TRANSFER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendente",
  APPROVED: "Aprovado",
  REJECTED: "Rejeitado",
  PAID: "Pago",
};

export const SETTLEMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendente",
  PROCESSING: "Processando",
  PAID: "Pago",
  FAILED: "Falhou",
};

export const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Rascunho",
  SCHEDULED: "Agendada",
  SENT: "Enviada",
  CANCELLED: "Cancelada",
};

export const SMS_TEMPLATE_TYPES: Record<string, string> = {
  WELCOME: "Boas-vindas (check-in)",
  ON_WAY: "Veículo a caminho",
  READY: "Veículo pronto",
  CANCELLED: "Cancelamento",
  PROMO: "Promoção",
};

export const RequestStatus = {
  PARKED: "PARKED", // veículo estacionado (check-in feito)
  REQUESTED: "REQUESTED", // cliente solicitou o veículo
  RETRIEVING: "RETRIEVING", // manobrista buscando
  READY: "READY", // veículo pronto / na porta
  DELIVERED: "DELIVERED", // entregue ao cliente
  CANCELLED: "CANCELLED",
} as const;
export type RequestStatus = (typeof RequestStatus)[keyof typeof RequestStatus];

export const STATUS_LABELS: Record<string, string> = {
  PARKED: "Estacionado",
  REQUESTED: "Solicitado",
  RETRIEVING: "Em busca",
  READY: "Pronto",
  DELIVERED: "Entregue",
  CANCELLED: "Cancelado",
};

// Cor do badge por status (classes utilitárias)
export const STATUS_STYLES: Record<string, string> = {
  PARKED: "bg-slate-100 text-slate-700 border-slate-200",
  REQUESTED: "bg-amber-100 text-amber-800 border-amber-200",
  RETRIEVING: "bg-blue-100 text-blue-800 border-blue-200",
  READY: "bg-emerald-100 text-emerald-800 border-emerald-200",
  DELIVERED: "bg-zinc-100 text-zinc-600 border-zinc-200",
  CANCELLED: "bg-red-100 text-red-700 border-red-200",
};

export const PaymentStatus = {
  PENDING: "PENDING",
  PAID: "PAID",
} as const;

export const PaymentMethod = {
  PIX: "PIX",
  CREDIT: "CREDIT",
  DEBIT: "DEBIT",
  CASH: "CASH",
} as const;

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  PIX: "PIX",
  CREDIT: "Cartão de Crédito",
  DEBIT: "Cartão de Débito",
  CASH: "Dinheiro",
};

// Status considerados "ativos" (em operação)
export const ACTIVE_STATUSES = ["PARKED", "REQUESTED", "RETRIEVING", "READY"];
