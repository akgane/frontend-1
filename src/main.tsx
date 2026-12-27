import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { refreshSession } from './features/auth';
import { router } from './app/router';
import { store } from './app/store';
import './styles.css';

// Роль из localStorage — только кэш: сверяем сессию с сервером (роль могли сменить или отключить аккаунт)
if (store.getState().auth.token) void store.dispatch(refreshSession());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>,
);
