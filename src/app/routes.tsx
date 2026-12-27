import type { LoaderFunctionArgs, RouteObject } from 'react-router-dom';
import { canAccess } from '../core/auth/permissions';
import type { AccessRule } from '../core/auth/permissions';
import { LoginPage, ProtectedRoute, RequireAccess } from '../features/auth';
import { selectRole } from '../features/auth/authSlice';
import { fetchProfile } from '../features/profiles/profilesSlice';
import { ACCESS } from './access';
import { Layout, NotFound, RouteError } from './Layout';
import {
  AdminIndex,
  AdminLayout,
  AuditPage,
  DashboardPage,
  loadProfiles,
  ReviewPage,
  SettingsPage,
  SystemPage,
  UsersPage,
} from './lazyPages';
import type { AppStore } from './store';

/**
 * Loader'ы выполняются ДО рендера element, то есть до RequireAccess.
 * Поэтому loader сам проверяет права: без них он ничего не запрашивает, а 403 покажет guard.
 */
const guardedLoader =
  (store: AppStore, rule: AccessRule, load: (args: LoaderFunctionArgs) => Promise<unknown>) =>
  async (args: LoaderFunctionArgs) => {
    if (!canAccess(selectRole(store.getState()), rule)) return null;
    await load(args);
    return null;
  };

/**
 * Дерево маршрутов (store передаётся явно, чтобы тесты могли собрать роутер со своим store).
 *
 *  /login
 *  [ProtectedRoute]                     — нужна аутентификация
 *    [Layout]                           — общая оболочка: меню, уведомления
 *      /                    dashboard:view
 *      /profiles            profiles:read   [ProfilesLayout: фильтры + список]
 *        (index)                            заглушка
 *        :profileId         loader          [ProfileDetailLayout: вкладки]
 *          (index)                          обзор
 *          history | similar
 *      /review              review:queue
 *      /settings            settings:threshold
 *      /admin               admin:users | audit:read | admin:system  [AdminLayout]
 *        users              admin:users
 *        audit              audit:read
 *        system             admin:system
 *      *                    404
 */
export function createRoutes(store: AppStore): RouteObject[] {
  return [
    {
      id: 'root',
      errorElement: <RouteError />,
      hydrateFallbackElement: <p className="muted">Загрузка…</p>,
      children: [
        { path: '/login', element: <LoginPage /> },
        {
          element: <ProtectedRoute />,
          children: [
            {
              element: <Layout />,
              errorElement: <RouteError />,
              children: [
                { index: true, element: <RequireAccess rule={ACCESS.dashboard}><DashboardPage /></RequireAccess> },
                {
                  path: 'profiles',
                  element: <RequireAccess rule={ACCESS.profiles} />,
                  children: [
                    {
                      // lazy React Router: код модуля грузится при первом заходе в /profiles/*
                      lazy: async () => ({ Component: (await loadProfiles()).ProfilesLayout }),
                      children: [
                        { index: true, lazy: async () => ({ Component: (await loadProfiles()).ProfilesIndex }) },
                        {
                          path: ':profileId',
                          // Данные карточки: loader запускает thunk; при уходе со страницы/быстром переключении
                          // React Router отменяет request.signal → thunk.abort() → запрос отменён.
                          loader: guardedLoader(store, ACCESS.profiles, async ({ params, request }) => {
                            const id = Number(params.profileId);
                            if (!Number.isInteger(id) || id <= 0) return;
                            const promise = store.dispatch(fetchProfile({ id }));
                            request.signal.addEventListener('abort', () => promise.abort());
                            await promise;
                          }),
                          // Смена фильтров (query string) не должна перезапускать loader карточки
                          shouldRevalidate: ({ currentParams, nextParams, defaultShouldRevalidate, formMethod }) =>
                            formMethod ? defaultShouldRevalidate : currentParams.profileId !== nextParams.profileId,
                          lazy: async () => ({ Component: (await loadProfiles()).ProfileDetailLayout }),
                          children: [
                            { index: true, lazy: async () => ({ Component: (await loadProfiles()).ProfileOverview }) },
                            { path: 'history', lazy: async () => ({ Component: (await loadProfiles()).ProfileHistory }) },
                            { path: 'similar', lazy: async () => ({ Component: (await loadProfiles()).ProfileSimilar }) },
                          ],
                        },
                      ],
                    },
                  ],
                },
                { path: 'review', element: <RequireAccess rule={ACCESS.review}><ReviewPage /></RequireAccess> },
                { path: 'settings', element: <RequireAccess rule={ACCESS.settings}><SettingsPage /></RequireAccess> },
                {
                  path: 'admin',
                  element: <RequireAccess rule={ACCESS.admin}><AdminLayout /></RequireAccess>,
                  children: [
                    { index: true, element: <AdminIndex /> },
                    { path: 'users', element: <RequireAccess rule={ACCESS.adminUsers}><UsersPage /></RequireAccess> },
                    { path: 'audit', element: <RequireAccess rule={ACCESS.adminAudit}><AuditPage /></RequireAccess> },
                    { path: 'system', element: <RequireAccess rule={ACCESS.adminSystem}><SystemPage /></RequireAccess> },
                  ],
                },
                { path: '*', element: <NotFound /> },
              ],
            },
          ],
        },
      ],
    },
  ];
}
