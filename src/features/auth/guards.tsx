import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { canAccess, hasPermission, ROLE_LABEL } from '../../core/auth/permissions';
import type { AccessRule, Permission } from '../../core/auth/permissions';
import { selectIsAuthenticated, selectRole } from './authSlice';

/**
 * Уровень 1 — аутентификация. Неавторизованный пользователь уходит на /login,
 * а полный адрес (путь + query string + hash) сохраняется, чтобы вернуть его после входа.
 */
export function ProtectedRoute() {
  const isAuth = useAppSelector(selectIsAuthenticated);
  const location = useLocation();
  if (!isAuth) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to="/login" state={{ from }} replace />;
  }
  return <Outlet />;
}

/**
 * Уровень 2 — авторизация по роли. Оборачивает ветку маршрутов (модуль).
 * Без нужных прав дочерние маршруты не рендерятся вообще, поэтому их lazy-чанки
 * (React.lazy внутри element) даже не загружаются.
 */
export function RequireAccess({ rule, children }: { rule: AccessRule; children?: ReactNode }) {
  const role = useAppSelector(selectRole);
  if (!canAccess(role, rule)) return <ForbiddenPage rule={rule} />;
  return <>{children ?? <Outlet />}</>;
}

/** Хук для условного UI: скрыть кнопку, пункт меню, колонку. */
export function usePermission(permission: Permission): boolean {
  const role = useAppSelector(selectRole);
  return hasPermission(role, permission);
}

export function Can({ permission, children, fallback = null }: { permission: Permission; children: ReactNode; fallback?: ReactNode }) {
  return <>{usePermission(permission) ? children : fallback}</>;
}

export function ForbiddenPage({ rule }: { rule?: AccessRule }) {
  const role = useAppSelector(selectRole);
  const need = [...(rule?.allOf ?? []), ...(rule?.anyOf ?? [])];
  return (
    <section className="card forbidden" role="alert" aria-label="Доступ запрещён">
      <h1>403 — доступ запрещён</h1>
      <p>
        У роли <strong>{role ? ROLE_LABEL[role] : 'гость'}</strong> нет прав на этот раздел.
      </p>
      {need.length > 0 && <p className="muted">Требуется: {need.join(rule?.anyOf?.length ? ' или ' : ', ')}</p>}
    </section>
  );
}
