import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { createRoutes } from '../app/routes';
import { makeStore } from '../app/store';
import type { Role } from '../core/auth/permissions';
import { issueToken } from '../core/api/mockServer';

const USERS: Record<Role, { id: number; username: string; displayName: string }> = {
  admin: { id: 1, username: 'admin', displayName: 'Алия Сапарова' },
  manager: { id: 2, username: 'manager', displayName: 'Данияр Ахметов' },
  user: { id: 3, username: 'user', displayName: 'Мария Ким' },
};

/** Store с уже выполненным входом под указанной ролью (токен выдан мок-сервером). */
export function storeAs(role: Role | null, overrideRole?: Role) {
  if (!role) return makeStore();
  const u = USERS[role];
  return makeStore({
    auth: { token: issueToken(u.username), user: { ...u, role: overrideRole ?? role }, status: 'idle', error: null },
  });
}

export function renderApp(store: ReturnType<typeof makeStore>, url: string, { strict = false } = {}) {
  const router = createMemoryRouter(createRoutes(store), { initialEntries: [url] });
  const app = (
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  );
  const utils = render(strict ? <StrictMode>{app}</StrictMode> : app);
  return { router, ...utils };
}
