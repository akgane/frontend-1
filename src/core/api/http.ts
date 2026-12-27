import { handleMockRequest, MockHttpError } from './mockServer';

/**
 * Единый транспорт для RTK Query (baseQuery) и для createAsyncThunk.
 * - подставляет токен из состояния (Authorization: Bearer …);
 * - поддерживает AbortSignal: отменённый запрос не меняет состояние приложения;
 * - нормализует ошибки к ApiError { status, message }.
 */

export interface HttpRequest {
  url: string;
  method?: string;
  body?: unknown;
}

export interface ApiError {
  status: number;
  message: string;
}

/** Минимальный срез состояния, нужный транспорту (core не зависит от features). */
export interface TransportState {
  auth: { token: string | null };
  settings: { simulateErrors: boolean };
}

export interface RequestContext {
  token: string | null;
  simulateErrors: boolean;
  signal?: AbortSignal;
}

export const contextFrom = (state: unknown, signal?: AbortSignal): RequestContext => {
  const s = state as TransportState;
  return { token: s.auth.token, simulateErrors: s.settings.simulateErrors, signal };
};

/* --------- задержка мок-сети. Случайная (джиттер), чтобы гонки запросов были воспроизводимы в UI */

let latency = { min: 250, max: 900 };
/** Позволяет тестам задать детерминированную задержку. Функция получает URL запроса. */
let latencyFn: ((url: string) => number) | null = null;

export function setMockLatency(min: number, max = min) {
  latency = { min, max };
  latencyFn = null;
}
export function setMockLatencyFn(fn: ((url: string) => number) | null) {
  latencyFn = fn;
}

const abortError = () => new DOMException('Запрос отменён', 'AbortError');

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const id = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(id);
        reject(abortError());
      },
      { once: true },
    );
  });
}

/** Счётчик реально выполненных (не отменённых) запросов: используется в тестах и отчёте. */
export const requestLog: { method: string; url: string; aborted: boolean }[] = [];

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function mockTransport<T>(req: HttpRequest, ctx: RequestContext): Promise<T> {
  const method = req.method ?? 'GET';
  const entry = { method, url: req.url, aborted: false };
  requestLog.push(entry);
  const ms = latencyFn ? latencyFn(req.url) : latency.min + Math.random() * (latency.max - latency.min);
  try {
    await sleep(ms, ctx.signal);
  } catch (e) {
    entry.aborted = true;
    throw e;
  }
  if (ctx.simulateErrors && req.url !== '/auth/login') {
    throw new HttpError(503, 'Сервис временно недоступен (имитация ошибки)');
  }
  try {
    const auth = ctx.token ? `Bearer ${ctx.token}` : undefined;
    // structuredClone: компоненты получают копию, как при настоящей сериализации JSON
    return structuredClone(handleMockRequest(method, req.url, req.body, { authorization: auth })) as T;
  } catch (e) {
    if (e instanceof MockHttpError) throw new HttpError(e.status, e.message);
    throw new HttpError(500, 'Внутренняя ошибка');
  }
}

const apiUrl = import.meta.env.VITE_API_URL as string | undefined;

async function fetchTransport<T>(req: HttpRequest, ctx: RequestContext): Promise<T> {
  const res = await fetch(apiUrl + req.url, {
    method: req.method ?? 'GET',
    signal: ctx.signal,
    headers: {
      'Content-Type': 'application/json',
      ...(ctx.token ? { Authorization: `Bearer ${ctx.token}` } : {}),
    },
    body: req.body === undefined ? undefined : JSON.stringify(req.body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new HttpError(res.status, text || `Ошибка запроса к API (${res.status})`);
  }
  return (await res.json()) as T;
}

/** Точка подмены источника данных: реальный REST API (VITE_API_URL) или мок-сервер. */
export const httpRequest: <T>(req: HttpRequest, ctx: RequestContext) => Promise<T> = apiUrl
  ? fetchTransport
  : mockTransport;

export const isAbortError = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

export function toApiError(e: unknown): ApiError {
  if (e instanceof HttpError) return { status: e.status, message: e.message };
  if (isAbortError(e)) return { status: 0, message: 'Запрос отменён' };
  return { status: 500, message: 'Не удалось выполнить запрос' };
}
