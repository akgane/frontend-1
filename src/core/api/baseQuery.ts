import { fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn } from '@reduxjs/toolkit/query/react';
import { handleMockRequest, MockHttpError } from './mockServer';

interface MockArgs {
  url: string;
  method?: string;
  body?: unknown;
}

export interface ApiError {
  status: number;
  message: string;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Минимальный тип состояния, который нужен слою данных (чтобы core не зависел от features). */
interface SimulationFlag {
  settings: { simulateErrors: boolean };
}

const mockBaseQuery: BaseQueryFn<MockArgs, unknown, ApiError> = async (args, api) => {
  await delay(500); // имитация сетевой задержки
  const state = api.getState() as SimulationFlag;
  if (state.settings.simulateErrors && args.url !== '/auth/login') {
    return { error: { status: 503, message: 'Сервис временно недоступен (имитация ошибки)' } };
  }
  try {
    return { data: handleMockRequest(args.method ?? 'GET', args.url, args.body) };
  } catch (e) {
    if (e instanceof MockHttpError) return { error: { status: e.status, message: e.message } };
    return { error: { status: 500, message: 'Внутренняя ошибка' } };
  }
};

const apiUrl = import.meta.env.VITE_API_URL as string | undefined;

/**
 * Точка подмены источника данных: реальный REST API или мок.
 * Весь остальной код работает с единым интерфейсом BaseQueryFn.
 */
export const baseQuery: BaseQueryFn<MockArgs, unknown, ApiError> = apiUrl
  ? async (args, api, extra) => {
      const raw = fetchBaseQuery({ baseUrl: apiUrl });
      const res = await raw(args, api, extra);
      if (res.error) {
        return { error: { status: Number(res.error.status) || 500, message: 'Ошибка запроса к API' } };
      }
      return { data: res.data };
    }
  : mockBaseQuery;
