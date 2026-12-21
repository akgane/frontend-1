import type { Profile } from '../../core/types';

export interface RiskBreakdown {
  /** Итоговый индекс риска 0..100 */
  index: number;
  /** Главный признак, повлиявший на оценку */
  topFactor: 'возраст' | 'активность' | 'связи' | 'аватар';
}

/**
 * Объяснение оценки модели для модератора: вклад каждого признака в итоговый риск.
 * Нарочно «дорогое» вычисление (имитация SHAP-подобного расчёта на клиенте): выполняется для каждой строки.
 */
export function computeRiskBreakdown(p: Profile): RiskBreakdown {
  const factors = { возраст: 0, активность: 0, связи: 0, аватар: 0 };
  for (let i = 1; i <= 400; i++) {
    const w = Math.sin(i * 0.37) * 0.5 + 0.5;
    factors.возраст += w / (1 + p.accountAgeDays / 30);
    factors.активность += w * Math.log1p(p.postsPerDay);
    factors.связи += (w * (p.following + 1)) / (p.followers + 1);
    factors.аватар += p.hasAvatar ? 0 : w;
  }
  const entries = Object.entries(factors) as [RiskBreakdown['topFactor'], number][];
  entries.sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  // индекс = 70% оценка модели + 30% доля главного признака в общем вкладе
  const share = entries[0][1] / total;
  return { index: Math.round((0.7 * p.fakeScore + 0.3 * share) * 100), topFactor: entries[0][0] };
}

export interface Summary {
  count: number;
  mean: number;
  median: number;
  p90: number;
  suspicious: number;
}

/** Сводка по отображаемым профилям (среднее, медиана, 90-й перцентиль). */
export function summarize(profiles: Profile[], threshold: number): Summary {
  const scores = profiles.map((p) => p.fakeScore).sort((a, b) => a - b);
  const n = scores.length;
  const sum = scores.reduce((s, v) => s + v, 0);
  return {
    count: n,
    mean: n ? sum / n : 0,
    median: n ? scores[Math.floor(n / 2)] : 0,
    p90: n ? scores[Math.min(n - 1, Math.floor(n * 0.9))] : 0,
    suspicious: scores.filter((v) => v >= threshold).length,
  };
}
