import { api } from '../../core/api/apiSlice';
import type { DecisionRequest, Profile } from '../../core/types';

export const reviewApi = api.injectEndpoints({
  endpoints: (b) => ({
    getProfiles: b.query<Profile[], void>({
      query: () => ({ url: '/profiles' }),
      providesTags: ['Profiles'],
    }),
    makeDecision: b.mutation<Profile, DecisionRequest>({
      query: (body) => ({ url: '/profiles/decision', method: 'POST', body }),
      // Оптимистичное обновление: UI меняется сразу, при ошибке изменение откатывается
      async onQueryStarted({ id, status }, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          reviewApi.util.updateQueryData('getProfiles', undefined, (draft) => {
            const p = draft.find((x) => x.id === id);
            if (p) p.status = status;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      // Статистика дашборда пересчитывается автоматически
      invalidatesTags: ['Stats'],
    }),
  }),
});
export const { useGetProfilesQuery, useMakeDecisionMutation } = reviewApi;
