import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery } from './baseQuery';

/**
 * Единственный экземпляр API. Фичи подключают свои эндпоинты через injectEndpoints,
 * поэтому не знают друг о друге, но делят общий кэш и систему тегов.
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Profiles', 'Stats'],
  endpoints: () => ({}),
});
