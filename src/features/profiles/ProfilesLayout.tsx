import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useMatch } from 'react-router-dom';
import type { ProfileSort, ReviewStatus } from '../../core/types';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { SEARCH_DEBOUNCE_MS } from './constants';
import { SORTS } from './searchParams';
import { useProfileSearch } from './useProfileSearch';
import { StatusBadge } from './StatusBadge';

/**
 * Общий layout модуля «Профили» (вложенные маршруты):
 *   /profiles               — фильтры + список + заглушка справа
 *   /profiles/:id           — фильтры + список + карточка (Outlet)
 *   /profiles/:id/history   — …вкладки карточки (вложенный Outlet)
 * Список и фильтры не размонтируются при переходе между профилями, поэтому
 * не перезапрашиваются и сохраняют прокрутку.
 */
export function ProfilesLayout() {
  const { params, update, retry, result, isLoading, isStale, error } = useProfileSearch();
  const location = useLocation();
  const activeId = Number(useMatch('/profiles/:profileId/*')?.params.profileId);

  // Поле поиска: локальное состояние ввода → debounce → URL (replace, чтобы не засорять историю)
  const [text, setText] = useState(params.q);
  const debounced = useDebounce(text.trim().toLowerCase(), SEARCH_DEBOUNCE_MS);
  useEffect(() => {
    if (debounced !== params.q) update({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- реагируем только на ввод
  }, [debounced]);
  // Обратная синхронизация: URL изменился извне («Назад», ссылка) → обновить поле
  useEffect(() => {
    setText((t) => (t.trim().toLowerCase() === params.q ? t : params.q));
  }, [params.q]);

  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <section>
      <h1>Каталог профилей</h1>
      <div className="filters" role="search">
        <input
          placeholder="Поиск по имени"
          aria-label="Поиск по имени"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select aria-label="Статус" value={params.status} onChange={(e) => update({ status: e.target.value as ReviewStatus | 'all' })}>
          <option value="all">Все статусы</option>
          <option value="pending">Ожидают</option>
          <option value="confirmed">Фейки</option>
          <option value="rejected">Настоящие</option>
        </select>
        <select aria-label="Минимальный score" value={params.minScore} onChange={(e) => update({ minScore: Number(e.target.value) })}>
          {[0, 0.3, 0.5, 0.7, 0.9].map((v) => (
            <option key={v} value={v}>{v === 0 ? 'Любой score' : `score ≥ ${v}`}</option>
          ))}
        </select>
        <select aria-label="Сортировка" value={params.sort} onChange={(e) => update({ sort: e.target.value as ProfileSort })}>
          {Object.entries(SORTS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        {isLoading && <span role="status" className="muted">Загрузка…</span>}
      </div>

      <div className="master-detail">
        <div className={`card list-pane${isStale ? ' stale' : ''}`} aria-busy={isLoading}>
          {error && (
            <div role="alert" className="error-box">
              <p>{error.message}</p>
              <button onClick={retry}>Повторить</button>
            </div>
          )}
          {!result && !error && <p className="muted">Загрузка…</p>}
          {result && (
            <>
              <p className="muted" aria-live="polite">Найдено: {result.total}</p>
              <ul className="profile-list">
                {result.items.map((p) => (
                  <li key={p.id} className={p.id === activeId ? 'active' : undefined}>
                    {/* search сохраняется: из карточки можно вернуться к тем же фильтрам */}
                    <Link to={{ pathname: `/profiles/${p.id}`, search: location.search }}>
                      <span>{p.username}</span>
                      <span className="muted">{p.fakeScore.toFixed(2)}</span>
                      <StatusBadge status={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
              {result.items.length === 0 && <p className="muted">Ничего не найдено.</p>}
              <nav className="pager" aria-label="Страницы">
                <button disabled={params.page <= 1} onClick={() => update({ page: params.page - 1 })}>←</button>
                <span>
                  {params.page} / {pages}
                </span>
                <button disabled={params.page >= pages} onClick={() => update({ page: params.page + 1 })}>→</button>
              </nav>
            </>
          )}
        </div>
        <div className="detail-pane">
          <Outlet />
        </div>
      </div>
    </section>
  );
}

export function ProfilesIndex() {
  return <p className="card muted">Выберите профиль в списке слева.</p>;
}
