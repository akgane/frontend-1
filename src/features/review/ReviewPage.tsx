import { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { ReviewStatus } from '../../core/types';
import { AsyncBoundary } from '../../shared/components/AsyncBoundary';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { notify } from '../notifications';
import { selectThreshold } from '../settings';
import { filterProfiles } from './filterProfiles';
import { ProfileTable } from './ProfileTable';
import { useGetProfilesQuery, useMakeDecisionMutation } from './reviewApi';

/** Container: данные, фильтры, мутации и уведомления. */
export function ReviewPage() {
  const dispatch = useAppDispatch();
  const threshold = useAppSelector(selectThreshold); // порог задаётся в другой фиче — связь только через store
  const { data, isLoading, error, refetch } = useGetProfilesQuery();
  const [makeDecision] = useMakeDecisionMutation();

  const [status, setStatus] = useState<ReviewStatus | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [onlySuspicious, setOnlySuspicious] = useState(false);
  const query = useDebounce(search);

  const visible = useMemo(
    () => filterProfiles(data ?? [], { status, query, onlySuspicious, threshold }),
    [data, status, query, onlySuspicious, threshold],
  );

  const onDecision = async (id: number, s: 'confirmed' | 'rejected') => {
    try {
      await makeDecision({ id, status: s }).unwrap();
      dispatch(notify('success', s === 'confirmed' ? `Профиль #${id} помечен как фейк` : `Профиль #${id} признан настоящим`));
    } catch {
      dispatch(notify('error', `Не удалось сохранить решение по профилю #${id}`));
    }
  };

  return (
    <section>
      <h1>Очередь проверки</h1>
      <div className="filters">
        <select value={status} onChange={(e) => setStatus(e.target.value as ReviewStatus | 'all')} aria-label="Статус">
          <option value="pending">Ожидают</option>
          <option value="confirmed">Фейки</option>
          <option value="rejected">Настоящие</option>
          <option value="all">Все</option>
        </select>
        <input placeholder="Поиск по имени" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="row">
          <input type="checkbox" checked={onlySuspicious} onChange={(e) => setOnlySuspicious(e.target.checked)} />
          Только выше порога ({threshold.toFixed(2)})
        </label>
      </div>
      <AsyncBoundary isLoading={isLoading} error={error as { message?: string } | undefined} onRetry={refetch}>
        <ProfileTable profiles={visible} threshold={threshold} onDecision={onDecision} />
      </AsyncBoundary>
    </section>
  );
}
