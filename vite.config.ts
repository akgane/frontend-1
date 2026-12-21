/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Режим `profiling` подменяет react-dom на сборку с поддержкой <Profiler> в production
// (нужна для измерений в bench/). Обычная сборка не затрагивается.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    alias: mode === 'profiling' ? { 'react-dom/client': 'react-dom/profiling' } : {},
  },
  test: {
    environment: 'jsdom',
    env: { VITE_PROFILE_COUNT: '48' },
    globals: true,
    setupFiles: './src/test-setup.ts',
  },
}));
