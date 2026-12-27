import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery } from './baseQuery';

/**
 * RTK Query (из Assignment 1–2) обслуживает дашборд и очередь проверки.
 * Новые модули Assignment 3 (каталог, карточка профиля, администрирование) работают
 * через createAsyncThunk; оба механизма используют общий транспорт http.ts.
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Profiles', 'Stats'],
  endpoints: () => ({}),
});
