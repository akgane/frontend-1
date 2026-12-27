import '@testing-library/jest-dom/vitest';
import { requestLog, setMockLatency } from './core/api/http';
import { resetMockDb } from './core/api/mockServer';

// jsdom не реализует прокрутку (её вызывает <ScrollRestoration>)
window.scrollTo = () => {};

// Быстрая, но асинхронная «сеть»: гонки и отмены в тестах настраиваются через setMockLatencyFn
beforeEach(() => {
  setMockLatency(5, 15);
  resetMockDb();
  requestLog.length = 0;
  localStorage.clear();
});
