import { api } from '../../core/api/apiSlice';
import type { Stats } from '../../core/types';

export const dashboardApi = api.injectEndpoints({
  endpoints: (b) => ({
    getStats: b.query<Stats, void>({
      query: () => ({ url: '/stats' }),
      providesTags: ['Stats'],
    }),
  }),
});
export const { useGetStatsQuery } = dashboardApi;
