import { memo } from 'react';
import { countRender } from '../../shared/PerfProfiler';
import type { Summary } from './riskAnalysis';

/** Presenter: сводка по отображаемым профилям. */
export const SummaryBar = memo(function SummaryBar({ summary, selectedCount }: { summary: Summary; selectedCount: number }) {
  countRender('SummaryBar');
  return (
    <div className="summary" aria-label="Сводка">
      <span>Показано: <strong>{summary.count}</strong></span>
      <span>Средний score: <strong>{summary.mean.toFixed(2)}</strong></span>
      <span>Медиана: <strong>{summary.median.toFixed(2)}</strong></span>
      <span>P90: <strong>{summary.p90.toFixed(2)}</strong></span>
      <span>Выше порога: <strong>{summary.suspicious}</strong></span>
      <span>Выбрано: <strong>{selectedCount}</strong></span>
    </div>
  );
});
