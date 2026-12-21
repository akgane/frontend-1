import type { DecisionRequest, LoginRequest, LoginResponse, Profile, Stats } from '../types';

/**
 * Встроенный мок-сервер: имитирует REST API ML-сервиса в памяти браузера.
 * Заменяется реальным API через переменную VITE_API_URL (см. baseQuery.ts).
 */

// Детерминированный генератор, чтобы данные были одинаковыми при каждом запуске
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Размер набора данных. Для Assignment 2 по умолчанию 5000 (минимум по заданию — 2000). */
const PROFILE_COUNT = Number(import.meta.env.VITE_PROFILE_COUNT ?? 5000);

function seedProfiles(): Profile[] {
  const rnd = mulberry32(42);
  return Array.from({ length: PROFILE_COUNT }, (_, i) => {
    const fake = rnd() < 0.45;
    const fakeScore = fake ? 0.55 + rnd() * 0.45 : rnd() * 0.6;
    return {
      id: i + 1,
      username: `user_${String(10000 + i * 7)}`,
      accountAgeDays: Math.round(fake ? rnd() * 60 : 30 + rnd() * 1500),
      followers: Math.round(fake ? rnd() * 80 : rnd() * 3000),
      following: Math.round(fake ? 400 + rnd() * 3000 : rnd() * 800),
      postsPerDay: +(fake ? 8 + rnd() * 40 : rnd() * 5).toFixed(1),
      hasAvatar: fake ? rnd() < 0.3 : rnd() < 0.9,
      fakeScore: +fakeScore.toFixed(2),
      status: 'pending' as const,
    };
  });
}

let profiles: Profile[] = seedProfiles();
const decidedAt = new Map<number, string>();

export function resetMockDb() {
  profiles = seedProfiles();
  decidedAt.clear();
}

export class MockHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function buildStats(): Stats {
  const bins = [0, 0, 0, 0, 0];
  profiles.forEach((p) => {
    bins[Math.min(4, Math.floor(p.fakeScore * 5))] += 1;
  });
  const scoreDistribution = bins.map((count, i) => ({
    range: `${(i * 0.2).toFixed(1)}–${((i + 1) * 0.2).toFixed(1)}`,
    count,
  }));

  const today = new Date();
  const dailyDetections = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const base = [3, 5, 4, 7, 6, 9, 5][i]; // «исторические» данные
    const today_ = [...decidedAt.values()].filter((v) => v === key).length;
    return { day: key.slice(5), count: base + today_ };
  });

  return {
    total: profiles.length,
    pending: profiles.filter((p) => p.status === 'pending').length,
    confirmed: profiles.filter((p) => p.status === 'confirmed').length,
    rejected: profiles.filter((p) => p.status === 'rejected').length,
    scoreDistribution,
    dailyDetections,
  };
}

export function handleMockRequest(method: string, url: string, body: unknown): unknown {
  if (method === 'POST' && url === '/auth/login') {
    const { username, password } = body as LoginRequest;
    if (username === 'moderator' && password === '1234') {
      const res: LoginResponse = { token: 'mock-jwt-token', username };
      return res;
    }
    throw new MockHttpError(401, 'Неверный логин или пароль');
  }

  if (method === 'GET' && url === '/stats') return buildStats();

  if (method === 'GET' && url === '/profiles') return profiles.map((p) => ({ ...p }));

  if (method === 'POST' && url === '/profiles/decision') {
    const { id, status } = body as DecisionRequest;
    const profile = profiles.find((p) => p.id === id);
    if (!profile) throw new MockHttpError(404, 'Профиль не найден');
    profile.status = status;
    if (status === 'confirmed') decidedAt.set(id, new Date().toISOString().slice(0, 10));
    return { ...profile };
  }

  throw new MockHttpError(404, `Маршрут не найден: ${method} ${url}`);
}
