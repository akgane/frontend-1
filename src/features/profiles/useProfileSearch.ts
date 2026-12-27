import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { ProfileSearchParams } from '../../core/types';
import { searchProfiles, searchRemembered, selectSearch } from './profilesSlice';
import { parseSearch, toQueryString } from './searchParams';

/**
 * Связка маршрутизации и асинхронных данных:
 *   URL (query string) → parseSearch → searchProfiles (createAsyncThunk) → store → UI
 *
 * - URL — источник истины; компонент меняет только URL, запрос — следствие изменения URL;
 * - эффект зависит от канонического ключа, поэтому «?page=1» и «» не порождают два запроса;
 * - cleanup эффекта вызывает promise.abort(): при быстрой смене фильтров предыдущий
 *   запрос отменяется (аналог switchMap), а в StrictMode двойной запуск эффекта не даёт дубля.
 */
export function useProfileSearch() {
  const dispatch = useAppDispatch();
  const [sp, setSp] = useSearchParams();
  const params = useMemo(() => parseSearch(sp), [sp]);
  const key = toQueryString(params);
  const search = useAppSelector(selectSearch);

  useEffect(() => {
    dispatch(searchRemembered(key));
    const promise = dispatch(searchProfiles({ params: parseSearch(new URLSearchParams(key)) }));
    return () => promise.abort();
  }, [dispatch, key]);

  /** Изменение фильтра: любой фильтр, кроме страницы, сбрасывает пагинацию на 1. */
  const update = useCallback(
    (patch: Partial<ProfileSearchParams>, opts: { replace?: boolean } = {}) => {
      const next = { ...params, ...patch, page: patch.page ?? 1 };
      setSp(toQueryString(next), { replace: opts.replace });
    },
    [params, setSp],
  );

  const retry = useCallback(() => void dispatch(searchProfiles({ params, force: true })), [dispatch, params]);

  return {
    params,
    update,
    retry,
    result: search.result,
    isLoading: search.status === 'loading',
    /** Показываемые данные относятся к другим фильтрам (идёт загрузка новых) */
    isStale: search.status === 'loading' && search.resultKey !== key,
    error: search.status === 'failed' ? search.error : null,
  };
}
