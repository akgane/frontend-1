import type { AccessRule } from '../core/auth/permissions';

/**
 * Правила доступа к модулям приложения. Используются в ДВУХ местах:
 * в дереве маршрутов (RequireAccess) и в главном меню (пункт не показывается).
 * Одна таблица → меню и guard'ы не могут разойтись.
 */
export const ACCESS = {
  dashboard: { allOf: ['dashboard:view'] },
  profiles: { allOf: ['profiles:read'] },
  review: { allOf: ['review:queue'] },
  settings: { allOf: ['settings:threshold'] },
  admin: { anyOf: ['admin:users', 'audit:read', 'admin:system'] },
  adminUsers: { allOf: ['admin:users'] },
  adminAudit: { allOf: ['audit:read'] },
  adminSystem: { allOf: ['admin:system'] },
} satisfies Record<string, AccessRule>;
