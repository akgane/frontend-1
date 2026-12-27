import { lazy } from 'react';

/**
 * Route-level code splitting (React.lazy): страница — отдельный чанк, загружается при первом рендере.
 * React.lazy стоит ВНУТРИ RequireAccess, поэтому пользователь без прав не скачивает даже код модуля.
 * Модуль «Профили» загружается через `lazy` самого React Router (см. routes.tsx): там чанк и данные
 * карточки грузятся параллельно.
 */
const loadDashboard = () => import('../features/dashboard').then((m) => ({ default: m.DashboardPage }));
const loadReview = () => import('../features/review').then((m) => ({ default: m.ReviewPage }));
// Импорт напрямую (не через barrel): barrel настроек статически нужен store для reducer'а
const loadSettings = () => import('../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }));
export const loadAdmin = () => import('../features/admin');
export const loadProfiles = () => import('../features/profiles');

export const DashboardPage = lazy(loadDashboard);
export const ReviewPage = lazy(loadReview);
export const SettingsPage = lazy(loadSettings);
export const AdminLayout = lazy(() => loadAdmin().then((m) => ({ default: m.AdminLayout })));
export const AdminIndex = lazy(() => loadAdmin().then((m) => ({ default: m.AdminIndex })));
export const UsersPage = lazy(() => loadAdmin().then((m) => ({ default: m.UsersPage })));
export const AuditPage = lazy(() => loadAdmin().then((m) => ({ default: m.AuditPage })));
export const SystemPage = lazy(() => loadAdmin().then((m) => ({ default: m.SystemPage })));

/** Предзагрузка чанка при наведении на пункт меню (меню показывает только разрешённые пункты). */
export const preloadRoute: Record<string, () => void> = {
  '/': () => void loadDashboard(),
  '/profiles': () => void loadProfiles(),
  '/review': () => void loadReview(),
  '/settings': () => void loadSettings(),
  '/admin': () => void loadAdmin(),
};
