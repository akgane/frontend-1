import type { Profile } from '../../core/types';
import { countRender } from '../../shared/PerfProfiler';
import { computeRiskBreakdown } from './riskAnalysis';

interface Props {
  profiles: Profile[];
  selected: Set<number>;
  threshold: number;
  onToggle: (id: number) => void;
  onDecision: (id: number, status: 'confirmed' | 'rejected') => void;
}

const STATUS_LABEL = { pending: 'Ожидает', confirmed: 'Фейк', rejected: 'Настоящий' } as const;

interface RowProps {
  profile: Profile;
  isSelected: boolean;
  suspicious: boolean;
  onToggle: () => void;
  onDecision: (status: 'confirmed' | 'rejected') => void;
}

/** Строка таблицы. BASELINE: без memo, риск пересчитывается при каждом рендере. */
function ProfileRow({ profile: p, isSelected, suspicious, onToggle, onDecision }: RowProps) {
  countRender('ProfileRow');
  const risk = computeRiskBreakdown(p);
  return (
    <div className={`grid-row${suspicious ? ' suspicious' : ''}`} role="row">
      <div role="cell"><input type="checkbox" checked={isSelected} onChange={onToggle} aria-label={`Выбрать ${p.username}`} /></div>
      <div role="cell">{p.username}</div>
      <div role="cell">{p.accountAgeDays}</div>
      <div role="cell">{p.followers} / {p.following}</div>
      <div role="cell">{p.postsPerDay}</div>
      <div role="cell">{p.fakeScore.toFixed(2)}</div>
      <div role="cell" title={`главный признак: ${risk.topFactor}`}>{risk.index} · {risk.topFactor}</div>
      <div role="cell">{STATUS_LABEL[p.status]}</div>
      <div role="cell" className="actions">
        {p.status === 'pending' && (
          <>
            <button className="danger" onClick={() => onDecision('confirmed')}>Фейк</button>
            <button onClick={() => onDecision('rejected')}>Настоящий</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Presenter: таблица профилей. BASELINE: рендерит ВСЕ строки сразу, колбэки создаются заново на каждый рендер. */
export function ProfileTable({ profiles, selected, threshold, onToggle, onDecision }: Props) {
  countRender('ProfileTable');
  if (profiles.length === 0) return <p className="muted">Нет профилей по заданным условиям.</p>;
  return (
    <div className="grid-table" role="table" aria-rowcount={profiles.length}>
      <div className="grid-row grid-head" role="row">
        <div role="columnheader" />
        <div role="columnheader">Профиль</div>
        <div role="columnheader">Возраст, дн.</div>
        <div role="columnheader">Подписчики / подписки</div>
        <div role="columnheader">Постов/день</div>
        <div role="columnheader">Fake score</div>
        <div role="columnheader">Индекс риска</div>
        <div role="columnheader">Статус</div>
        <div role="columnheader" />
      </div>
      {profiles.map((p) => (
        <ProfileRow
          key={p.id}
          profile={p}
          isSelected={selected.has(p.id)}
          suspicious={p.fakeScore >= threshold}
          onToggle={() => onToggle(p.id)}
          onDecision={(s) => onDecision(p.id, s)}
        />
      ))}
    </div>
  );
}
