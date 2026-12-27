import { Suspense } from 'react';
import { isRouteErrorResponse, Link, NavLink, Outlet, ScrollRestoration, useNavigation, useRouteError } from 'react-router-dom';
import { canAccess, ROLE_LABEL } from '../core/auth/permissions';
import type { AccessRule } from '../core/auth/permissions';
import { loggedOut, selectCurrentUser } from '../features/auth';
import { NotificationCenter } from '../features/notifications';
import { selectLastSearch } from '../features/profiles/profilesSlice';
import { ACCESS } from './access';
import { useAppDispatch, useAppSelector } from './hooks';
import { preloadRoute } from './lazyPages';

const NAV: { to: string; label: string; rule: AccessRule; end?: boolean }[] = [
  { to: '/', label: 'Дашборд', rule: ACCESS.dashboard, end: true },
  { to: '/profiles', label: 'Профили', rule: ACCESS.profiles },
  { to: '/review', label: 'Проверка', rule: ACCESS.review },
  { to: '/settings', label: 'Настройки', rule: ACCESS.settings },
  { to: '/admin', label: 'Управление', rule: ACCESS.admin },
];

/** Общая оболочка всех защищённых страниц: меню по правам роли, индикатор навигации, уведомления. */
export function Layout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectCurrentUser);
  const lastSearch = useAppSelector(selectLastSearch);
  const navigation = useNavigation();

  return (
    <div className="shell">
      {navigation.state === 'loading' && <div className="nav-progress" role="progressbar" aria-label="Переход" />}
      <header className="topbar">
        <strong>FakeGuard</strong>
        <nav aria-label="Главное меню">
          {NAV.filter((item) => canAccess(user?.role, item.rule)).map((item) => (
            <NavLink
              key={item.to}
              // «Профили» возвращает к последним фильтрам каталога (сохранение состояния навигации)
              to={item.to === '/profiles' && lastSearch ? `/profiles?${lastSearch}` : item.to}
              end={item.end}
              onMouseEnter={preloadRoute[item.to]}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <span className="spacer" />
        {user && (
          <span className="muted">
            {user.displayName} · <span className={`role-badge ${user.role}`}>{ROLE_LABEL[user.role]}</span>
          </span>
        )}
        <button onClick={() => dispatch(loggedOut())}>Выйти</button>
      </header>
      <main>
        <Suspense fallback={<p role="status" className="muted">Загрузка страницы…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <NotificationCenter />
      <ScrollRestoration />
    </div>
  );
}

export function NotFound() {
  return (
    <section className="card">
      <h1>404 — страница не найдена</h1>
      <Link to="/">На главную</Link>
    </section>
  );
}

/** errorElement: исключение при рендере, ошибка loader'а или не загрузившийся lazy-чанк. */
export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Неизвестная ошибка';
  return (
    <section className="card error-box" role="alert">
      <h1>Что-то пошло не так</h1>
      <p>{message}</p>
      <button onClick={() => window.location.reload()}>Перезагрузить страницу</button>
    </section>
  );
}
