import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../core/api/apiSlice';
import type { LoginRequest, LoginResponse } from '../../core/types';

interface AuthState {
  token: string | null;
  username: string | null;
}

const STORAGE_KEY = 'fakeguard-auth';

function load(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AuthState;
  } catch {
    /* повреждённое хранилище игнорируем */
  }
  return { token: null, username: null };
}

const authSlice = createSlice({
  name: 'auth',
  initialState: load(),
  reducers: {
    loggedOut: () => {
      localStorage.removeItem(STORAGE_KEY);
      return { token: null, username: null };
    },
    loggedIn: (_s, a: PayloadAction<LoginResponse>) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(a.payload));
      return a.payload;
    },
  },
});

export const { loggedOut, loggedIn } = authSlice.actions;
export const authReducer = authSlice.reducer;
export const selectIsAuthenticated = (s: { auth: AuthState }) => s.auth.token !== null;
export const selectUsername = (s: { auth: AuthState }) => s.auth.username;

/** Эндпоинт входа подключается к общему API, не меняя core. */
export const authApi = api.injectEndpoints({
  endpoints: (b) => ({
    login: b.mutation<LoginResponse, LoginRequest>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(loggedIn(data));
        } catch {
          /* ошибку показывает форма */
        }
      },
    }),
  }),
});
export const { useLoginMutation } = authApi;
