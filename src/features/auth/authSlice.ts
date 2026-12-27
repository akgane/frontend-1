import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { canAccess, hasPermission } from '../../core/auth/permissions';
import type { AccessRule, Permission } from '../../core/auth/permissions';
import { createApiThunk } from '../../core/api/createApiThunk';
import type { AsyncStatus } from '../../core/api/createApiThunk';
import { contextFrom, httpRequest, toApiError } from '../../core/api/http';
import type { LoginRequest, LoginResponse, SessionUser } from '../../core/types';

interface AuthState {
  token: string | null;
  user: SessionUser | null;
  status: AsyncStatus;
  error: string | null;
}

const STORAGE_KEY = 'fakeguard-auth';

function load(): AuthState {
  const empty: AuthState = { token: null, user: null, status: 'idle', error: null };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const { token, user } = JSON.parse(raw) as Pick<AuthState, 'token' | 'user'>;
      if (token && user?.role) return { ...empty, token, user };
    }
  } catch {
    /* повреждённое хранилище игнорируем */
  }
  return empty;
}

const persist = (s: Pick<AuthState, 'token' | 'user'>) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: s.token, user: s.user }));

/** Вход: createAsyncThunk; condition не даёт отправить форму второй раз, пока идёт запрос. */
export const login = createApiThunk(
  'auth/login',
  async (body: LoginRequest, { getState, signal, rejectWithValue }) => {
    try {
      return await httpRequest<LoginResponse>({ url: '/auth/login', method: 'POST', body }, contextFrom(getState(), signal));
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  { condition: (_arg, { getState }) => (getState() as unknown as { auth: AuthState }).auth.status !== 'loading' },
);

/**
 * Сверка сессии с сервером при старте приложения: роль могла измениться (админ её поменял)
 * или учётная запись отключена. Роль в localStorage — только кэш, источник истины — сервер.
 */
export const refreshSession = createApiThunk('auth/refresh', async (_: void, { getState, signal, rejectWithValue }) => {
  try {
    return await httpRequest<SessionUser>({ url: '/auth/me' }, contextFrom(getState(), signal));
  } catch (e) {
    return rejectWithValue(toApiError(e));
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: load,
  reducers: {
    loggedOut: () => {
      localStorage.removeItem(STORAGE_KEY);
      return { token: null, user: null, status: 'idle' as const, error: null };
    },
    /** Сервер ответил 401 на любой запрос: сессия недействительна. */
    sessionExpired: (_s, a: PayloadAction<string>) => {
      localStorage.removeItem(STORAGE_KEY);
      return { token: null, user: null, status: 'idle' as const, error: a.payload };
    },
  },
  extraReducers: (b) => {
    b.addCase(login.pending, (s) => {
      s.status = 'loading';
      s.error = null;
    })
      .addCase(login.fulfilled, (s, a) => {
        s.status = 'succeeded';
        s.token = a.payload.token;
        s.user = a.payload.user;
        persist(s);
      })
      .addCase(login.rejected, (s, a) => {
        s.status = 'failed';
        s.error = a.payload?.message ?? 'Не удалось войти';
      })
      .addCase(refreshSession.fulfilled, (s, a) => {
        s.user = a.payload;
        persist(s);
      });
  },
});

export const { loggedOut, sessionExpired } = authSlice.actions;
export const authReducer = authSlice.reducer;

type S = { auth: AuthState };
export const selectIsAuthenticated = (s: S) => s.auth.token !== null;
export const selectCurrentUser = (s: S) => s.auth.user;
export const selectRole = (s: S) => s.auth.user?.role ?? null;
export const selectUsername = (s: S) => s.auth.user?.username ?? null;
export const selectAuthStatus = (s: S) => s.auth.status;
export const selectAuthError = (s: S) => s.auth.error;
export const selectHasPermission = (permission: Permission) => (s: S) => hasPermission(selectRole(s), permission);
export const selectCanAccess = (rule: AccessRule) => (s: S) => canAccess(selectRole(s), rule);
