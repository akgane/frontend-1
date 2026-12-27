import { createSlice } from '@reduxjs/toolkit';
import type { Role } from '../../core/auth/permissions';
import { createApiThunk } from '../../core/api/createApiThunk';
import type { AsyncStatus } from '../../core/api/createApiThunk';
import { contextFrom, httpRequest, toApiError } from '../../core/api/http';
import type { ApiError } from '../../core/api/http';
import type { DecisionEvent, UserAccount } from '../../core/types';
import { loggedOut, sessionExpired } from '../auth/authSlice';

interface Loadable<T> {
  data: T;
  status: AsyncStatus;
  error: ApiError | null;
}

interface AdminState {
  users: Loadable<UserAccount[]>;
  audit: Loadable<DecisionEvent[]>;
  /** id пользователей, по которым идёт сохранение */
  saving: number[];
}

const initialState: AdminState = {
  users: { data: [], status: 'idle', error: null },
  audit: { data: [], status: 'idle', error: null },
  saving: [],
};

type RootLike = { admin: AdminState };

export const fetchUsers = createApiThunk(
  'admin/fetchUsers',
  async (_: void, { getState, signal, rejectWithValue }) => {
    try {
      return await httpRequest<UserAccount[]>({ url: '/users' }, contextFrom(getState(), signal));
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

export const updateUser = createApiThunk(
  'admin/updateUser',
  async ({ id, ...patch }: { id: number; role?: Role; active?: boolean }, { getState, signal, rejectWithValue }) => {
    try {
      return await httpRequest<UserAccount>({ url: `/users/${id}`, method: 'PATCH', body: patch }, contextFrom(getState(), signal));
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  { condition: ({ id }, { getState }) => !(getState() as unknown as RootLike).admin.saving.includes(id) },
);

export const fetchAudit = createApiThunk(
  'admin/fetchAudit',
  async (_: void, { getState, signal, rejectWithValue }) => {
    try {
      return await httpRequest<DecisionEvent[]>({ url: '/audit' }, contextFrom(getState(), signal));
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
);

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchUsers.pending, (s) => {
      s.users.status = 'loading';
      s.users.error = null;
    })
      .addCase(fetchUsers.fulfilled, (s, a) => {
        s.users = { data: a.payload, status: 'succeeded', error: null };
      })
      .addCase(fetchUsers.rejected, (s, a) => {
        s.users.status = a.meta.aborted ? 'idle' : 'failed';
        if (!a.meta.aborted) s.users.error = a.payload ?? null;
      })
      .addCase(updateUser.pending, (s, a) => {
        s.saving.push(a.meta.arg.id);
      })
      .addCase(updateUser.fulfilled, (s, a) => {
        s.saving = s.saving.filter((id) => id !== a.meta.arg.id);
        const i = s.users.data.findIndex((u) => u.id === a.payload.id);
        if (i >= 0) s.users.data[i] = a.payload;
      })
      .addCase(updateUser.rejected, (s, a) => {
        s.saving = s.saving.filter((id) => id !== a.meta.arg.id);
      })
      .addCase(fetchAudit.pending, (s) => {
        s.audit.status = 'loading';
        s.audit.error = null;
      })
      .addCase(fetchAudit.fulfilled, (s, a) => {
        s.audit = { data: a.payload, status: 'succeeded', error: null };
      })
      .addCase(fetchAudit.rejected, (s, a) => {
        s.audit.status = a.meta.aborted ? (s.audit.data.length ? 'succeeded' : 'idle') : 'failed';
        if (!a.meta.aborted) s.audit.error = a.payload ?? null;
      })
      .addCase(loggedOut, () => initialState)
      .addCase(sessionExpired, () => initialState);
  },
});

export const adminReducer = adminSlice.reducer;
export const selectUsers = (s: RootLike) => s.admin.users;
export const selectAudit = (s: RootLike) => s.admin.audit;
export const selectSaving = (s: RootLike) => s.admin.saving;
