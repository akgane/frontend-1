import type { ProfileSearchParams, ProfileSort, ReviewStatus } from '../../core/types';

/**
 * Query string — единственный источник истины для фильтров каталога:
 * ссылку можно отправить коллеге, обновить страницу, пройти «Назад/Вперёд» — фильтры сохраняются.
 * Любое значение из URL проверяется: мусор заменяется значением по умолчанию.
 */

export const DEFAULT_SEARCH: ProfileSearchParams = { q: '', status: 'all', minScore: 0, sort: 'score_desc', page: 1 };

const STATUSES: (ReviewStatus | 'all')[] = ['all', 'pending', 'confirmed', 'rejected'];
export const SORTS: Record<ProfileSort, string> = {
  score_desc: 'Score ↓',
  score_asc: 'Score ↑',
  age_asc: 'Сначала новые аккаунты',
  followers_desc: 'Больше подписчиков',
};

export function parseSearch(sp: URLSearchParams): ProfileSearchParams {
  const status = sp.get('status') as ReviewStatus | 'all' | null;
  const sort = sp.get('sort') as ProfileSort | null;
  const minScore = Number(sp.get('minScore'));
  const page = Number(sp.get('page'));
  return {
    q: (sp.get('q') ?? '').trim().toLowerCase().slice(0, 50),
    status: status && STATUSES.includes(status) ? status : DEFAULT_SEARCH.status,
    minScore: Number.isFinite(minScore) && minScore >= 0 && minScore <= 1 ? Math.round(minScore * 100) / 100 : 0,
    sort: sort && sort in SORTS ? sort : DEFAULT_SEARCH.sort,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/**
 * Каноническая строка параметров (только отличные от умолчаний, в фиксированном порядке).
 * Используется и как URL, и как ключ кэша: одинаковые фильтры → одинаковый ключ → без повторного запроса.
 */
export function toQueryString(p: ProfileSearchParams): string {
  const sp = new URLSearchParams();
  if (p.q) sp.set('q', p.q);
  if (p.status !== DEFAULT_SEARCH.status) sp.set('status', p.status);
  if (p.minScore > 0) sp.set('minScore', String(p.minScore));
  if (p.sort !== DEFAULT_SEARCH.sort) sp.set('sort', p.sort);
  if (p.page > 1) sp.set('page', String(p.page));
  return sp.toString();
}
