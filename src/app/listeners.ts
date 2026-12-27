import { createListenerMiddleware, isAnyOf, isRejectedWithValue } from '@reduxjs/toolkit';
import { api } from '../core/api/apiSlice';
import type { ApiError } from '../core/api/http';
import { loggedOut, login, sessionExpired } from '../features/auth/authSlice';
import { notify } from '../features/notifications/notificationsSlice';

/**
 * Централизованная обработка ошибок авторизации для ВСЕХ асинхронных операций
 * (и createAsyncThunk, и RTK Query — оба отклоняются через rejectWithValue):
 *  401 → сессия недействительна: выход и переход на /login (ProtectedRoute);
 *  403 → у роли нет прав (UI устарел, например админ только что сменил роль): уведомление.
 */
export function createAppListeners() {
  const mw = createListenerMiddleware();

  mw.startListening({
    matcher: isRejectedWithValue,
    effect: (action, { dispatch, getState }) => {
      const err = action.payload as ApiError | undefined;
      if (!err || login.rejected.match(action)) return;
      const isAuth = (getState() as { auth: { token: string | null } }).auth.token !== null;
      if (err.status === 401 && isAuth) {
        dispatch(sessionExpired(err.message));
        dispatch(notify('error', err.message));
      } else if (err.status === 403) {
        dispatch(notify('error', err.message));
      }
    },
  });

  // Кэш RTK Query принадлежит пользователю — при выходе он сбрасывается
  mw.startListening({
    matcher: isAnyOf(loggedOut, sessionExpired),
    effect: (_a, { dispatch }) => {
      dispatch(api.util.resetApiState());
    },
  });

  return mw;
}
