import { createAsyncThunk } from '@reduxjs/toolkit';
import type { ApiError, TransportState } from './http';

/**
 * createAsyncThunk с заранее заданными типами: ошибка всегда ApiError (rejectValue),
 * состояние содержит токен и флаг имитации сбоев (нужны транспорту).
 */
export const createApiThunk = createAsyncThunk.withTypes<{
  rejectValue: ApiError;
  state: TransportState;
}>();

/** Статус асинхронной операции в slice: loading / success / error. */
export type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed';
