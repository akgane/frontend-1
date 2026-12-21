import { lazy } from 'react';

/**
 * Route-level code splitting: каждая страница — отдельный чанк, загружается при первом переходе.
 * Функции load* также используются для предзагрузки чанка при наведении на пункт меню (скрывает задержку).
 */
const loadDashboard = () => import('../features/dashboard').then((m) => ({ default: m.DashboardPage }));
const loadReview = () => import('../features/review').then((m) => ({ default: m.ReviewPage }));
// Импорт напрямую (не через barrel): barrel настроек статически нужен store для reducer'а
const loadSettings = () => import('../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }));

export const DashboardPage = lazy(loadDashboard);
export const ReviewPage = lazy(loadReview);
export const SettingsPage = lazy(loadSettings);

export const preloadRoute: Record<string, () => void> = {
  '/': () => void loadDashboard(),
  '/review': () => void loadReview(),
  '/settings': () => void loadSettings(),
};
