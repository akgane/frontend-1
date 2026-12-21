import { useCallback, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { ReviewStatus } from '../../core/types';
import { AsyncBoundary } from '../../shared/components/AsyncBoundary';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { PerfProfiler, countRender } from '../../shared/PerfProfiler';
import { notify } from '../notifications';
import { selectThreshold } from '../settings';
import { filterProfiles } from './filterProfiles';
import { ProfileTable } from './ProfileTable';
import { useGetProfilesQuery, useMakeDecisionMutation } from './reviewApi';
import { summarize } from './riskAnalysis';
import { SummaryBar } from './SummaryBar';

/** Container: данные, фильтры, выбор строк, мутации и уведомления. */
export function ReviewPage() {
  countRender('ReviewPage');
  const dispatch = useAppDispatch();
  const threshold = useAppSelector(selectThreshold);
  const { data, isLoading, error, refetch } = useGetProfilesQuery();
  const [makeDecision] = useMakeDecisionMutation();

  const [status, setStatus] = useState<ReviewStatus | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [onlySuspicious, setOnlySuspicious] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const query = useDebounce(search);

  // useMemo: фильтрация/сортировка и сводка пересчитываются только при смене входных данных,
  // а не при каждом нажатии клавиши или выборе строки
  const visible = useMemo(
    () => filterProfiles(data ?? [], { status, query, onlySuspicious, threshold }),
    [data, status, query, onlySuspicious, threshold],
  );
  const summary = useMemo(() => summarize(visible, threshold), [visible, threshold]);

  // useCallback: стабильные ссылки на обработчики — иначе React.memo у строк бесполезен
  const toggle = useCallback(
    (id: number) =>
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );

  const onDecision = useCallback(
    async (id: number, s: 'confirmed' | 'rejected') => {
      try {
        await makeDecision({ id, status: s }).unwrap();
        dispatch(notify('success', s === 'confirmed' ? `Профиль #${id} помечен как фейк` : `Профиль #${id} признан настоящим`));
      } catch {
        dispatch(notify('error', `Не удалось сохранить решение по профилю #${id}`));
      }
    },
    [makeDecision, dispatch],
  );

  const confirmSelected = async () => {
    const ids = visible.filter((p) => selected.has(p.id) && p.status === 'pending').map((p) => p.id);
    try {
      await Promise.all(ids.map((id) => makeDecision({ id, status: 'confirmed' }).unwrap()));
      dispatch(notify('success', `Помечено как фейк: ${ids.length}`));
      setSelected(new Set());
    } catch {
      dispatch(notify('error', 'Не удалось применить массовое решение'));
    }
  };

  return (
    <PerfProfiler id="ReviewPage">
      <section>
        <h1>Очередь проверки</h1>
        <div className="filters">
          <select value={status} onChange={(e) => setStatus(e.target.value as ReviewStatus | 'all')} aria-label="Статус">
            <option value="pending">Ожидают</option>
            <option value="confirmed">Фейки</option>
            <option value="rejected">Настоящие</option>
            <option value="all">Все</option>
          </select>
          <input placeholder="Поиск по имени" aria-label="Поиск по имени" value={search} onChange={(e) => setSearch(e.target.value)} />
          <label className="row">
            <input type="checkbox" checked={onlySuspicious} onChange={(e) => setOnlySuspicious(e.target.checked)} />
            Только выше порога ({threshold.toFixed(2)})
          </label>
          <button onClick={confirmSelected} disabled={selected.size === 0}>Пометить выбранные как фейк</button>
        </div>
        <AsyncBoundary isLoading={isLoading} error={error as { message?: string } | undefined} onRetry={refetch}>
          <SummaryBar summary={summary} selectedCount={selected.size} />
          <ProfileTable profiles={visible} selected={selected} threshold={threshold} onToggle={toggle} onDecision={onDecision} />
        </AsyncBoundary>
      </section>
    </PerfProfiler>
  );
}
