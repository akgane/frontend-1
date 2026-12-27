import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../core/api/apiSlice';
import { createApiThunk } from '../../core/api/createApiThunk';
import type { AsyncStatus } from '../../core/api/createApiThunk';
import { contextFrom, httpRequest, toApiError } from '../../core/api/http';
import type { ApiError } from '../../core/api/http';
import type { DecisionRequest, Profile, ProfileDetail, ProfileSearchParams, ProfileSearchResult, ReviewStatus } from '../../core/types';
import { loggedOut, sessionExpired } from '../auth/authSlice';
import { toQueryString } from './searchParams';

/** Сколько миллисекунд результат считается свежим (повторный заход не делает запрос). */
export const CACHE_TTL_MS = 30_000;

interface SearchState {
  /** Ключ (каноническая query string) последнего ЗАПРОШЕННОГО поиска */
  key: string | null;
  /** Ключ поиска, результат которого сейчас лежит в result (может отличаться, пока идёт новый запрос) */
  resultKey: string | null;
  result: ProfileSearchResult | null;
  status: AsyncStatus;
  error: ApiError | null;
  /** requestId актуального запроса: ответы «старых» запросов игнорируются */
  requestId: string | null;
  fetchedAt: number | null;
}

interface DetailEntry {
  status: AsyncStatus;
  data: ProfileDetail | null;
  error: ApiError | null;
  requestId: string | null;
  fetchedAt: number | null;
}

export interface ProfilesState {
  search: SearchState;
  details: Record<number, DetailEntry>;
  /** Решения в процессе отправки: прежний статус (для отката) и новый (оптимистичный) */
  pendingDecisions: Record<number, { previous: ReviewStatus; next: ReviewStatus }>;
  /** Последняя query string каталога — чтобы пункт меню возвращал к тем же фильтрам */
  lastSearch: string;
}

const initialState: ProfilesState = {
  search: { key: null, resultKey: null, result: null, status: 'idle', error: null, requestId: null, fetchedAt: null },
  details: {},
  pendingDecisions: {},
  lastSearch: '',
};

type RootLike = { profiles: ProfilesState };
const isFresh = (fetchedAt: number | null) => fetchedAt !== null && Date.now() - fetchedAt < CACHE_TTL_MS;

/* ======================================================================= thunks */

/**
 * Поиск профилей (серверная фильтрация + пагинация).
 * - condition: тот же ключ и свежий результат → запрос не отправляется (дедупликация);
 * - signal: передаётся в транспорт, вызов promise.abort() реально отменяет запрос;
 * - requestId: в reducer'ах принимается только ответ последнего запроса.
 */
export const searchProfiles = createApiThunk(
  'profiles/search',
  async ({ params }: { params: ProfileSearchParams; force?: boolean }, { getState, signal, rejectWithValue }) => {
    const qs = new URLSearchParams(toQueryString(params));
    try {
      return await httpRequest<ProfileSearchResult>({ url: `/profiles/search?${qs}` }, contextFrom(getState(), signal));
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  {
    condition: ({ params, force }, { getState }) => {
      const { search } = (getState() as unknown as RootLike).profiles;
      const key = toQueryString(params);
      if (force) return true;
      return !(search.resultKey === key && search.status === 'succeeded' && isFresh(search.fetchedAt));
    },
  },
);

/** Карточка профиля по id из URL (/profiles/:profileId). Вызывается из loader'а маршрута. */
export const fetchProfile = createApiThunk(
  'profiles/fetchOne',
  async ({ id }: { id: number; force?: boolean }, { getState, signal, rejectWithValue }) => {
    try {
      return await httpRequest<ProfileDetail>({ url: `/profiles/${id}` }, contextFrom(getState(), signal));
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  {
    condition: ({ id, force }, { getState }) => {
      const entry = (getState() as unknown as RootLike).profiles.details[id];
      return !!force || !(entry?.status === 'succeeded' && isFresh(entry.fetchedAt));
    },
  },
);

/**
 * Решение по профилю (только роли с profiles:decide — сервер тоже проверяет).
 * Оптимистичное обновление в pending, откат в rejected.
 * condition: повторный клик по той же кнопке, пока запрос идёт, не отправит второй запрос.
 */
export const decideProfile = createApiThunk(
  'profiles/decide',
  async (body: DecisionRequest, { getState, signal, dispatch, rejectWithValue }) => {
    try {
      const updated = await httpRequest<Profile>({ url: '/profiles/decision', method: 'POST', body }, contextFrom(getState(), signal));
      // Данные RTK Query (дашборд, очередь проверки) тоже устарели — инвалидируем их теги
      dispatch(api.util.invalidateTags(['Stats', 'Profiles']));
      void dispatch(fetchProfile({ id: body.id, force: true })); // обновить историю решений
      return updated;
    } catch (e) {
      return rejectWithValue(toApiError(e));
    }
  },
  {
    condition: ({ id }, { getState }) => !(id in (getState() as unknown as RootLike).profiles.pendingDecisions),
  },
);

/* ======================================================================= slice */

function patchStatus(s: ProfilesState, id: number, status: ReviewStatus) {
  const inList = s.search.result?.items.find((p) => p.id === id);
  if (inList) inList.status = status;
  const detail = s.details[id]?.data;
  if (detail) detail.profile.status = status;
}

const profilesSlice = createSlice({
  name: 'profiles',
  initialState,
  reducers: {
    searchRemembered: (s, a: PayloadAction<string>) => {
      s.lastSearch = a.payload;
    },
  },
  extraReducers: (b) => {
    b.addCase(searchProfiles.pending, (s, a) => {
      // Предыдущий результат остаётся на экране (stale-while-revalidate), список лишь затемняется
      s.search.status = 'loading';
      s.search.error = null;
      s.search.key = toQueryString(a.meta.arg.params);
      s.search.requestId = a.meta.requestId;
    })
      .addCase(searchProfiles.fulfilled, (s, a) => {
        if (s.search.requestId !== a.meta.requestId) return; // ответ устаревшего запроса — игнорируем
        s.search.status = 'succeeded';
        s.search.result = a.payload;
        s.search.resultKey = toQueryString(a.meta.arg.params);
        s.search.fetchedAt = Date.now();
        s.search.requestId = null;
      })
      .addCase(searchProfiles.rejected, (s, a) => {
        if (s.search.requestId !== a.meta.requestId) return;
        s.search.requestId = null;
        if (a.meta.aborted) {
          // Отмена — не ошибка: возвращаемся к состоянию последнего успешного результата
          s.search.status = s.search.result ? 'succeeded' : 'idle';
          return;
        }
        s.search.status = 'failed';
        s.search.error = a.payload ?? { status: 0, message: a.error.message ?? 'Ошибка' };
      })

      .addCase(fetchProfile.pending, (s, a) => {
        const prev = s.details[a.meta.arg.id];
        s.details[a.meta.arg.id] = {
          data: prev?.data ?? null,
          fetchedAt: prev?.fetchedAt ?? null,
          status: 'loading',
          error: null,
          requestId: a.meta.requestId,
        };
      })
      .addCase(fetchProfile.fulfilled, (s, a) => {
        const e = s.details[a.meta.arg.id];
        if (!e || e.requestId !== a.meta.requestId) return;
        Object.assign(e, { status: 'succeeded', data: a.payload, fetchedAt: Date.now(), requestId: null });
        // Если решение ещё в полёте, ответ мог быть сформирован до него — сохраняем оптимистичный статус
        const pending = s.pendingDecisions[a.meta.arg.id];
        if (pending) e.data!.profile.status = pending.next;
      })
      .addCase(fetchProfile.rejected, (s, a) => {
        const e = s.details[a.meta.arg.id];
        if (!e || e.requestId !== a.meta.requestId) return;
        e.requestId = null;
        if (a.meta.aborted) {
          e.status = e.data ? 'succeeded' : 'idle';
          return;
        }
        e.status = 'failed';
        e.error = a.payload ?? { status: 0, message: a.error.message ?? 'Ошибка' };
      })

      .addCase(decideProfile.pending, (s, a) => {
        const { id, status } = a.meta.arg;
        const current = s.details[id]?.data?.profile.status ?? s.search.result?.items.find((p) => p.id === id)?.status ?? 'pending';
        s.pendingDecisions[id] = { previous: current, next: status };
        patchStatus(s, id, status);
      })
      .addCase(decideProfile.fulfilled, (s, a) => {
        delete s.pendingDecisions[a.meta.arg.id];
        patchStatus(s, a.payload.id, a.payload.status);
      })
      .addCase(decideProfile.rejected, (s, a) => {
        const { id } = a.meta.arg;
        const pending = s.pendingDecisions[id];
        delete s.pendingDecisions[id];
        if (pending) patchStatus(s, id, pending.previous); // откат
      })

      // Данные одного пользователя не должны быть видны следующему
      .addCase(loggedOut, () => initialState)
      .addCase(sessionExpired, () => initialState);
  },
});

export const { searchRemembered } = profilesSlice.actions;
export const profilesReducer = profilesSlice.reducer;

export const selectSearch = (s: RootLike) => s.profiles.search;
export const selectLastSearch = (s: RootLike) => s.profiles.lastSearch;
export const selectDetail = (id: number) => (s: RootLike) => s.profiles.details[id];
export const selectIsDeciding = (id: number) => (s: RootLike) => id in s.profiles.pendingDecisions;
