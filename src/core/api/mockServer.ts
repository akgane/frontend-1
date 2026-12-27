import { hasPermission, ROLES } from '../auth/permissions';
import type { Permission, Role } from '../auth/permissions';
import type {
  DecisionEvent,
  DecisionRequest,
  LoginRequest,
  LoginResponse,
  Profile,
  ProfileDetail,
  ProfileSearchResult,
  ProfileSort,
  SessionUser,
  Stats,
  UserAccount,
} from '../types';

/**
 * Встроенный мок-сервер: имитирует REST API ML-сервиса в памяти браузера.
 * Заменяется реальным API через переменную VITE_API_URL (см. http.ts).
 *
 * Важно для Assignment 3: сервер САМ проверяет токен и права роли. Клиентские guard'ы
 * только скрывают недоступный UI; запрос в обход интерфейса всё равно получит 401/403.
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

/** Размер набора данных. По умолчанию 5000 (из Assignment 2). */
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

interface UserRecord extends UserAccount {
  password: string;
}

/** Демо-учётные записи: по одной на каждую роль (пароль у всех 1234). */
function seedUsers(): UserRecord[] {
  return [
    { id: 1, username: 'admin', displayName: 'Алия Сапарова', role: 'admin', active: true, password: '1234' },
    { id: 2, username: 'manager', displayName: 'Данияр Ахметов', role: 'manager', active: true, password: '1234' },
    { id: 3, username: 'user', displayName: 'Мария Ким', role: 'user', active: true, password: '1234' },
    { id: 4, username: 'analyst2', displayName: 'Ерлан Бекович', role: 'user', active: true, password: '1234' },
    { id: 5, username: 'blocked', displayName: 'Отключённый аккаунт', role: 'manager', active: false, password: '1234' },
  ];
}

let profiles: Profile[] = seedProfiles();
let users: UserRecord[] = seedUsers();
let decisions: DecisionEvent[] = [];

export function resetMockDb() {
  profiles = seedProfiles();
  users = seedUsers();
  decisions = [];
}

export class MockHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/* ------------------------------------------------------------------ токены */

const SECRET = 'fakeguard-mock-secret';
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

/** Простая хеш-функция вместо HMAC: в мок-сервере нужна только проверка целостности токена. */
function sign(payload: string): string {
  let h = 2166136261;
  const s = payload + SECRET;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Выдаёт «JWT-подобный» токен: payload + подпись. Роль в токен НЕ кладётся — сервер берёт её из БД. */
export function issueToken(username: string, ttlMs = TOKEN_TTL_MS): string {
  const payload = btoa(JSON.stringify({ sub: username, exp: Date.now() + ttlMs }));
  return `fg.${payload}.${sign(payload)}`;
}

function authenticate(authorization: string | undefined): UserRecord {
  const token = authorization?.replace(/^Bearer /, '');
  const [prefix, payload, signature] = token?.split('.') ?? [];
  if (prefix !== 'fg' || !payload || sign(payload) !== signature) {
    throw new MockHttpError(401, 'Требуется вход в систему');
  }
  const { sub, exp } = JSON.parse(atob(payload)) as { sub: string; exp: number };
  if (exp < Date.now()) throw new MockHttpError(401, 'Сессия истекла, войдите снова');
  const user = users.find((u) => u.username === sub);
  if (!user || !user.active) throw new MockHttpError(401, 'Учётная запись отключена');
  return user;
}

function authorize(authorization: string | undefined, permission: Permission): UserRecord {
  const user = authenticate(authorization);
  if (!hasPermission(user.role, permission)) {
    throw new MockHttpError(403, 'Недостаточно прав для этой операции');
  }
  return user;
}

const toSession = ({ id, username, displayName, role }: UserRecord): SessionUser => ({ id, username, displayName, role });
const toAccount = ({ password: _p, ...rest }: UserRecord): UserAccount => rest;

/* ------------------------------------------------------------------ данные */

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
    const today_ = decisions.filter((e) => e.status === 'confirmed' && e.at.slice(0, 10) === key).length;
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

const SORTERS: Record<ProfileSort, (a: Profile, b: Profile) => number> = {
  score_desc: (a, b) => b.fakeScore - a.fakeScore || a.id - b.id,
  score_asc: (a, b) => a.fakeScore - b.fakeScore || a.id - b.id,
  age_asc: (a, b) => a.accountAgeDays - b.accountAgeDays || a.id - b.id,
  followers_desc: (a, b) => b.followers - a.followers || a.id - b.id,
};

export const SEARCH_PAGE_SIZE = 25;

function searchProfiles(qs: URLSearchParams): ProfileSearchResult {
  const q = (qs.get('q') ?? '').trim().toLowerCase();
  const status = qs.get('status') ?? 'all';
  const minScore = Number(qs.get('minScore') ?? 0) || 0;
  const sort = (qs.get('sort') ?? 'score_desc') as ProfileSort;
  const pageSize = Math.min(100, Number(qs.get('pageSize')) || SEARCH_PAGE_SIZE);
  if (!(sort in SORTERS)) throw new MockHttpError(400, `Неизвестная сортировка: ${sort}`);

  const filtered = profiles
    .filter((p) => status === 'all' || p.status === status)
    .filter((p) => !q || p.username.includes(q))
    .filter((p) => p.fakeScore >= minScore)
    .sort(SORTERS[sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, Number(qs.get('page')) || 1));
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize).map((p) => ({ ...p })),
    total: filtered.length,
    page,
    pageSize,
  };
}

function profileDetail(id: number): ProfileDetail {
  const profile = profiles.find((p) => p.id === id);
  if (!profile) throw new MockHttpError(404, `Профиль #${id} не найден`);
  const similar = profiles
    .filter((p) => p.id !== id && Math.abs(p.fakeScore - profile.fakeScore) <= 0.02 && p.hasAvatar === profile.hasAvatar)
    .slice(0, 5)
    .map(({ id: sid, username, fakeScore, status }) => ({ id: sid, username, fakeScore, status }));
  return {
    profile: { ...profile },
    history: decisions.filter((e) => e.profileId === id).reverse(),
    similar,
  };
}

/* ------------------------------------------------------------------ маршрутизация запросов */

export interface MockRequestHeaders {
  authorization?: string;
}

export function handleMockRequest(method: string, rawUrl: string, body: unknown, headers: MockRequestHeaders = {}): unknown {
  const { pathname: url, searchParams } = new URL(rawUrl, 'http://mock.local');
  const auth = headers.authorization;
  let m: RegExpMatchArray | null;

  if (method === 'POST' && url === '/auth/login') {
    const { username, password } = body as LoginRequest;
    const user = users.find((u) => u.username === username && u.password === password);
    if (!user) throw new MockHttpError(401, 'Неверный логин или пароль');
    if (!user.active) throw new MockHttpError(403, 'Учётная запись отключена администратором');
    const res: LoginResponse = { token: issueToken(user.username), user: toSession(user) };
    return res;
  }

  if (method === 'GET' && url === '/auth/me') return toSession(authenticate(auth));

  if (method === 'GET' && url === '/stats') {
    authorize(auth, 'dashboard:view');
    return buildStats();
  }

  // Полная очередь для страницы «Проверка» (Assignment 2): только менеджер и админ
  if (method === 'GET' && url === '/profiles') {
    authorize(auth, 'review:queue');
    return profiles.map((p) => ({ ...p }));
  }

  if (method === 'GET' && url === '/profiles/search') {
    authorize(auth, 'profiles:read');
    return searchProfiles(searchParams);
  }

  if (method === 'GET' && (m = url.match(/^\/profiles\/(\d+)$/))) {
    authorize(auth, 'profiles:read');
    return profileDetail(Number(m[1]));
  }

  if (method === 'POST' && url === '/profiles/decision') {
    const actor = authorize(auth, 'profiles:decide');
    const { id, status } = body as DecisionRequest;
    const profile = profiles.find((p) => p.id === id);
    if (!profile) throw new MockHttpError(404, 'Профиль не найден');
    profile.status = status;
    decisions.push({ id: decisions.length + 1, profileId: id, status, by: actor.username, at: new Date().toISOString() });
    return { ...profile };
  }

  if (method === 'GET' && url === '/audit') {
    authorize(auth, 'audit:read');
    return [...decisions].reverse().slice(0, 200);
  }

  if (method === 'GET' && url === '/users') {
    authorize(auth, 'admin:users');
    return users.map(toAccount);
  }

  if (method === 'PATCH' && (m = url.match(/^\/users\/(\d+)$/))) {
    const actor = authorize(auth, 'admin:users');
    const target = users.find((u) => u.id === Number(m![1]));
    if (!target) throw new MockHttpError(404, 'Пользователь не найден');
    const patch = body as Partial<Pick<UserAccount, 'role' | 'active'>>;
    if (target.id === actor.id) throw new MockHttpError(409, 'Нельзя изменить собственную роль или статус');
    if (patch.role !== undefined && !ROLES.includes(patch.role as Role)) throw new MockHttpError(400, 'Неизвестная роль');
    Object.assign(target, patch);
    return toAccount(target);
  }

  throw new MockHttpError(404, `Маршрут не найден: ${method} ${url}`);
}
