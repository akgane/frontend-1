import { Profiler } from 'react';
import type { ProfilerOnRenderCallback, ReactNode } from 'react';

declare global {
  interface Window {
    __PERF__?: {
      commits: { id: string; phase: string; actual: number; base: number; t: number }[];
      renders: Record<string, number>;
    };
  }
}

const onRender: ProfilerOnRenderCallback = (id, phase, actual, base) => {
  window.__PERF__?.commits.push({ id, phase, actual, base, t: performance.now() });
};

/**
 * Измерительная обёртка (<Profiler>) для экспериментов Assignment 2.
 * Пишет результаты в window.__PERF__, если стенд (bench/) создал этот объект; иначе ничего не делает.
 */
export function PerfProfiler({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Profiler id={id} onRender={onRender}>
      {children}
    </Profiler>
  );
}

/** Счётчик рендеров компонента (для поиска лишних перерисовок). Вызывается в теле компонента. */
export function countRender(name: string) {
  const p = window.__PERF__;
  if (p) p.renders[name] = (p.renders[name] ?? 0) + 1;
}
