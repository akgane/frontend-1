import { memo, useMemo } from 'react';
import { List } from 'react-window';
import type { RowComponentProps } from 'react-window';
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
  onToggle: (id: number) => void;
  onDecision: (id: number, status: 'confirmed' | 'rejected') => void;
}

/**
 * Строка таблицы. React.memo: перерисовывается только при смене СВОИХ props
 * (профиль, флаги выбора/порога). useMemo: дорогой индекс риска считается только при смене профиля.
 */
const ProfileRow = memo(function ProfileRow({ profile: p, isSelected, suspicious, onToggle, onDecision }: RowProps) {
  countRender('ProfileRow');
  const risk = useMemo(() => computeRiskBreakdown(p), [p]);
  return (
    <div className={`grid-row${suspicious ? ' suspicious' : ''}`} role="row">
      <div role="cell"><input type="checkbox" checked={isSelected} onChange={() => onToggle(p.id)} aria-label={`Выбрать ${p.username}`} /></div>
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
            <button className="danger" onClick={() => onDecision(p.id, 'confirmed')}>Фейк</button>
            <button onClick={() => onDecision(p.id, 'rejected')}>Настоящий</button>
          </>
        )}
      </div>
    </div>
  );
});

const ROW_HEIGHT = 44;
const VIEWPORT_HEIGHT = 560;

type VirtualRowProps = Omit<Props, 'profiles' | 'selected'> & { profiles: Profile[]; selected: Set<number> };

/** Тонкая обёртка для react-window: позиционирует строку; сама строка (memo) не знает о виртуализации. */
function VirtualRow({ index, style, profiles, selected, threshold, onToggle, onDecision }: RowComponentProps<VirtualRowProps>) {
  const p = profiles[index];
  return (
    <div style={style} role="presentation">
      <ProfileRow
        profile={p}
        isSelected={selected.has(p.id)}
        suspicious={p.fakeScore >= threshold}
        onToggle={onToggle}
        onDecision={onDecision}
      />
    </div>
  );
}

/**
 * Presenter: таблица профилей с виртуализацией (react-window):
 * в DOM находятся только видимые строки + небольшой запас (overscan), а не все 5000.
 */
export const ProfileTable = memo(function ProfileTable({ profiles, selected, threshold, onToggle, onDecision }: Props) {
  countRender('ProfileTable');
  const rowProps = useMemo(
    () => ({ profiles, selected, threshold, onToggle, onDecision }),
    [profiles, selected, threshold, onToggle, onDecision],
  );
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
      <List
        rowComponent={VirtualRow}
        rowCount={profiles.length}
        rowHeight={ROW_HEIGHT}
        rowProps={rowProps}
        overscanCount={4}
        style={{ height: Math.min(VIEWPORT_HEIGHT, profiles.length * ROW_HEIGHT) }}
      />
    </div>
  );
});
