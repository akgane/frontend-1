import type { BaseQueryFn } from '@reduxjs/toolkit/query/react';
import { contextFrom, httpRequest, toApiError } from './http';
import type { ApiError, HttpRequest } from './http';

export type { ApiError } from './http';

/**
 * baseQuery для RTK Query поверх общего транспорта (http.ts):
 * тот же токен, та же обработка ошибок и отмена, что и у createAsyncThunk.
 */
export const baseQuery: BaseQueryFn<HttpRequest, unknown, ApiError> = async (args, api) => {
  try {
    return { data: await httpRequest(args, contextFrom(api.getState(), api.signal)) };
  } catch (e) {
    return { error: toApiError(e) };
  }
};
