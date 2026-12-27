/**
 * Спецификация ролей и прав (единый источник истины для клиента И мок-сервера).
 * UI проверяет права, чтобы не показывать недоступное; сервер проверяет те же права,
 * чтобы запрос в обход UI всё равно был отклонён.
 */

export const ROLES = ['admin', 'manager', 'user'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Администратор',
  manager: 'Менеджер (старший модератор)',
  user: 'Пользователь (аналитик)',
};

export type Permission =
  | 'dashboard:view' //  дашборд со статистикой
  | 'profiles:read' //   каталог профилей, поиск, карточка профиля
  | 'profiles:decide' // решение «фейк / настоящий»
  | 'review:queue' //    очередь проверки (5000 профилей, массовые решения)
  | 'settings:threshold' // порог подозрительности
  | 'audit:read' //      журнал решений
  | 'admin:users' //     управление пользователями и ролями
  | 'admin:system'; //   системные настройки (имитация сбоев API)

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  user: ['dashboard:view', 'profiles:read'],
  manager: ['dashboard:view', 'profiles:read', 'profiles:decide', 'review:queue', 'settings:threshold', 'audit:read'],
  admin: [
    'dashboard:view',
    'profiles:read',
    'profiles:decide',
    'review:queue',
    'settings:threshold',
    'audit:read',
    'admin:users',
    'admin:system',
  ],
};

export function hasPermission(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}

/** Требование доступа к маршруту: все права из allOf и хотя бы одно из anyOf. */
export interface AccessRule {
  allOf?: Permission[];
  anyOf?: Permission[];
}

export function canAccess(role: Role | null | undefined, rule: AccessRule): boolean {
  if (!role) return false;
  const all = (rule.allOf ?? []).every((p) => hasPermission(role, p));
  const any = !rule.anyOf?.length || rule.anyOf.some((p) => hasPermission(role, p));
  return all && any;
}
