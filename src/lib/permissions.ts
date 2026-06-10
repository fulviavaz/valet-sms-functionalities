// Matriz de permissões granulares por cargo.
// Controla quais abas/ações cada papel enxerga dentro dos painéis.

export const Permission = {
  VIEW_OVERVIEW: "view_overview",
  VIEW_REQUESTS: "view_requests",
  VIEW_TRANSFERS: "view_transfers",
  VIEW_OFFLINE: "view_offline",
  VIEW_PRICING: "view_pricing",
  VIEW_TEAM: "view_team",
  VIEW_REPORTS: "view_reports",
  MANAGE_TEAM: "manage_team",
  MANAGE_PRICING: "manage_pricing",
  FINANCIAL_ACCESS: "financial_access",
  APPROVE_TRANSFERS: "approve_transfers",
  MANAGE_ESTABLISHMENT: "manage_establishment",
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

const ALL: Permission[] = Object.values(Permission);

const MATRIX: Record<string, Permission[]> = {
  ADMIN_MASTER: ALL,
  ADMIN_ESTABELECIMENTO: ALL.filter((p) => p !== Permission.APPROVE_TRANSFERS),
  FINANCEIRO: [
    Permission.VIEW_OVERVIEW,
    Permission.VIEW_REQUESTS,
    Permission.VIEW_TRANSFERS,
    Permission.VIEW_OFFLINE,
    Permission.VIEW_REPORTS,
    Permission.FINANCIAL_ACCESS,
  ],
  GERENTE: [
    Permission.VIEW_OVERVIEW,
    Permission.VIEW_REQUESTS,
    Permission.VIEW_PRICING,
    Permission.VIEW_TEAM,
    Permission.VIEW_REPORTS,
    Permission.MANAGE_TEAM,
    Permission.MANAGE_PRICING,
  ],
  SUPERVISOR: [
    Permission.VIEW_OVERVIEW,
    Permission.VIEW_REQUESTS,
    Permission.VIEW_OFFLINE,
    Permission.VIEW_REPORTS,
  ],
  MANOBRISTA: [Permission.VIEW_OVERVIEW, Permission.VIEW_REQUESTS],
  ATENDENTE: [Permission.VIEW_OVERVIEW, Permission.VIEW_REQUESTS],
};

export function hasPermission(role: string, permission: Permission): boolean {
  return MATRIX[role]?.includes(permission) ?? false;
}

export function permissionsFor(role: string): Permission[] {
  return MATRIX[role] ?? [];
}
