import { useEffect } from 'react';
import { Navigate, NavLink, Outlet } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { hasPermission, ROLE_LABEL, ROLES } from '../../core/auth/permissions';
import type { Permission, Role } from '../../core/auth/permissions';
import { AsyncBoundary } from '../../shared/components/AsyncBoundary';
import { selectCurrentUser, selectRole } from '../auth/authSlice';
import { notify } from '../notifications/notificationsSlice';
import { selectSimulateErrors, setSimulateErrors } from '../settings/settingsSlice';
import { StatusBadge } from '../profiles/StatusBadge';
import { fetchAudit, fetchUsers, selectAudit, selectSaving, selectUsers, updateUser } from './adminSlice';

/** Вкладки модуля и права, которые нужны для каждой. Меню показывает только доступные. */
export const ADMIN_TABS: { path: string; label: string; permission: Permission }[] = [
  { path: 'users', label: 'Пользователи и роли', permission: 'admin:users' },
  { path: 'audit', label: 'Журнал решений', permission: 'audit:read' },
  { path: 'system', label: 'Система', permission: 'admin:system' },
];

/** Общий layout модуля «Управление»: вложенное меню + Outlet. */
export function AdminLayout() {
  const role = useAppSelector(selectRole);
  const tabs = ADMIN_TABS.filter((t) => hasPermission(role, t.permission));
  return (
    <section>
      <h1>Управление</h1>
      <nav className="tabs" aria-label="Разделы управления">
        {tabs.map((t) => (
          <NavLink key={t.path} to={t.path}>{t.label}</NavLink>
        ))}
      </nav>
      <Outlet />
    </section>
  );
}

/** /admin → первая доступная роли вкладка (менеджер попадает в журнал, админ — в пользователей). */
export function AdminIndex() {
  const role = useAppSelector(selectRole);
  const first = ADMIN_TABS.find((t) => hasPermission(role, t.permission));
  return first ? <Navigate to={first.path} replace /> : null;
}

export function UsersPage() {
  const dispatch = useAppDispatch();
  const users = useAppSelector(selectUsers);
  const saving = useAppSelector(selectSaving);
  const me = useAppSelector(selectCurrentUser);

  useEffect(() => {
    const p = dispatch(fetchUsers());
    return () => p.abort();
  }, [dispatch]);

  const change = async (id: number, patch: { role?: Role; active?: boolean }) => {
    const res = await dispatch(updateUser({ id, ...patch }));
    if (updateUser.fulfilled.match(res)) dispatch(notify('success', `Пользователь ${res.payload.username} обновлён`));
    else if (res.payload && res.payload.status !== 403) dispatch(notify('error', res.payload.message));
  };

  return (
    <AsyncBoundary isLoading={users.status !== 'failed' && users.status !== 'succeeded' && users.data.length === 0} error={users.error} onRetry={() => void dispatch(fetchUsers())}>
      <table className="table" aria-label="Пользователи">
        <thead>
          <tr><th>Логин</th><th>Имя</th><th>Роль</th><th>Активен</th></tr>
        </thead>
        <tbody>
          {users.data.map((u) => {
            const self = u.id === me?.id;
            const busy = saving.includes(u.id);
            return (
              <tr key={u.id}>
                <td>{u.username}{self && <span className="muted"> (вы)</span>}</td>
                <td>{u.displayName}</td>
                <td>
                  <select
                    aria-label={`Роль ${u.username}`}
                    value={u.role}
                    disabled={self || busy}
                    onChange={(e) => void change(u.id, { role: e.target.value as Role })}
                  >
                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Активен ${u.username}`}
                    checked={u.active}
                    disabled={self || busy}
                    onChange={(e) => void change(u.id, { active: e.target.checked })}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </AsyncBoundary>
  );
}

export function AuditPage() {
  const dispatch = useAppDispatch();
  const audit = useAppSelector(selectAudit);
  useEffect(() => {
    const p = dispatch(fetchAudit());
    return () => p.abort();
  }, [dispatch]);
  return (
    <AsyncBoundary isLoading={audit.status !== 'failed' && audit.status !== 'succeeded' && audit.data.length === 0} error={audit.error} onRetry={() => void dispatch(fetchAudit())}>
      {audit.data.length === 0 ? (
        <p className="muted">Решений пока нет.</p>
      ) : (
        <table className="table" aria-label="Журнал решений">
          <thead>
            <tr><th>Когда</th><th>Модератор</th><th>Профиль</th><th>Решение</th></tr>
          </thead>
          <tbody>
            {audit.data.map((e) => (
              <tr key={e.id}>
                <td>{new Date(e.at).toLocaleString('ru-RU')}</td>
                <td>{e.by}</td>
                <td><NavLink to={`/profiles/${e.profileId}/history`}>#{e.profileId}</NavLink></td>
                <td><StatusBadge status={e.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </AsyncBoundary>
  );
}

export function SystemPage() {
  const dispatch = useAppDispatch();
  const simulateErrors = useAppSelector(selectSimulateErrors);
  return (
    <div className="card">
      <label className="field row">
        <input type="checkbox" checked={simulateErrors} onChange={(e) => dispatch(setSimulateErrors(e.target.checked))} />
        Имитировать сбой API (503) — для демонстрации error-состояний
      </label>
    </div>
  );
}
