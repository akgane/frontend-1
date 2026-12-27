import { NavLink, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { ProfileDetail } from '../../core/types';
import { Can } from '../auth/guards';
import { notify } from '../notifications/notificationsSlice';
import { computeRiskBreakdown } from '../review/riskAnalysis';
import { decideProfile, fetchProfile, selectDetail, selectIsDeciding } from './profilesSlice';
import { StatusBadge } from './StatusBadge';

/**
 * Вложенный layout карточки: /profiles/:profileId(/history|/similar).
 * Данные загружает loader маршрута (см. app/routes.tsx) ещё до рендера — параллельно с чанком.
 * Компонент только читает состояние из store и показывает loading / error / данные.
 */
export function ProfileDetailLayout() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const id = Number(useParams().profileId);
  const entry = useAppSelector(selectDetail(id));

  if (!Number.isInteger(id) || id <= 0) return <p className="card error-box" role="alert">Некорректный id профиля</p>;
  if (!entry || (entry.status === 'loading' && !entry.data)) return <p className="card muted" role="status">Загрузка профиля…</p>;
  if (entry.status === 'failed' && !entry.data) {
    return (
      <div className="card error-box" role="alert">
        <p>{entry.error?.message}</p>
        {entry.error?.status !== 404 && <button onClick={() => void dispatch(fetchProfile({ id, force: true }))}>Повторить</button>}
      </div>
    );
  }
  const detail = entry.data!;
  const tab = (to: string, label: string) => (
    <NavLink to={{ pathname: to, search: location.search }} end>
      {label}
    </NavLink>
  );

  return (
    <article className="card" aria-label={`Профиль ${detail.profile.username}`}>
      <header className="detail-head">
        <h2>
          {detail.profile.username} <span className="muted">#{detail.profile.id}</span>
        </h2>
        <StatusBadge status={detail.profile.status} />
        {entry.status === 'loading' && <span className="muted">обновление…</span>}
      </header>
      <nav className="tabs" aria-label="Разделы профиля">
        {tab('.', 'Обзор')}
        {tab('history', `История (${detail.history.length})`)}
        {tab('similar', 'Похожие')}
      </nav>
      <Outlet context={detail} />
    </article>
  );
}

const useDetail = () => useOutletContext<ProfileDetail>();

export function ProfileOverview() {
  const { profile: p } = useDetail();
  const dispatch = useAppDispatch();
  const deciding = useAppSelector(selectIsDeciding(p.id));
  const risk = computeRiskBreakdown(p);

  const decide = async (status: 'confirmed' | 'rejected') => {
    const res = await dispatch(decideProfile({ id: p.id, status }));
    if (decideProfile.fulfilled.match(res)) {
      dispatch(notify('success', status === 'confirmed' ? `Профиль #${p.id} помечен как фейк` : `Профиль #${p.id} признан настоящим`));
    } else if (res.payload && res.payload.status !== 403 && res.payload.status !== 401) {
      // 401/403 показывает глобальный обработчик (app/listeners.ts)
      dispatch(notify('error', `Решение не сохранено: ${res.payload.message}`));
    }
  };

  return (
    <div>
      <dl className="facts">
        <dt>Возраст аккаунта</dt><dd>{p.accountAgeDays} дн.</dd>
        <dt>Подписчики / подписки</dt><dd>{p.followers} / {p.following}</dd>
        <dt>Постов в день</dt><dd>{p.postsPerDay}</dd>
        <dt>Аватар</dt><dd>{p.hasAvatar ? 'есть' : 'нет'}</dd>
        <dt>Fake score</dt><dd>{p.fakeScore.toFixed(2)}</dd>
        <dt>Индекс риска</dt><dd>{risk.index} (главный признак: {risk.topFactor})</dd>
      </dl>
      <Can permission="profiles:decide" fallback={<p className="muted">Роль «Пользователь»: только просмотр, решения недоступны.</p>}>
        <div className="actions">
          <button className="danger" disabled={deciding || p.status === 'confirmed'} onClick={() => void decide('confirmed')}>
            Пометить как фейк
          </button>
          <button disabled={deciding || p.status === 'rejected'} onClick={() => void decide('rejected')}>
            Признать настоящим
          </button>
          {deciding && <span className="muted">Сохранение…</span>}
        </div>
      </Can>
    </div>
  );
}

export function ProfileHistory() {
  const { history } = useDetail();
  if (history.length === 0) return <p className="muted">Решений по профилю ещё не было.</p>;
  return (
    <table className="table">
      <thead>
        <tr><th>Когда</th><th>Кто</th><th>Решение</th></tr>
      </thead>
      <tbody>
        {history.map((e) => (
          <tr key={e.id}>
            <td>{new Date(e.at).toLocaleString('ru-RU')}</td>
            <td>{e.by}</td>
            <td><StatusBadge status={e.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ProfileSimilar() {
  const { similar } = useDetail();
  const location = useLocation();
  if (similar.length === 0) return <p className="muted">Похожих профилей нет.</p>;
  return (
    <ul className="profile-list">
      {similar.map((s) => (
        <li key={s.id}>
          {/* Абсолютный путь + те же фильтры: переход на соседний профиль внутри того же layout */}
          <NavLink to={{ pathname: `/profiles/${s.id}`, search: location.search }}>
            <span>{s.username}</span>
            <span className="muted">{s.fakeScore.toFixed(2)}</span>
            <StatusBadge status={s.status} />
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
