import { filterProfiles } from '../features/review/filterProfiles';
import type { Profile } from '../core/types';

const mk = (id: number, username: string, fakeScore: number, status: Profile['status'] = 'pending'): Profile => ({
  id, username, fakeScore, status, accountAgeDays: 1, followers: 1, following: 1, postsPerDay: 1, hasAvatar: true,
});
const data = [mk(1, 'alice', 0.2), mk(2, 'bot_77', 0.9), mk(3, 'bot_12', 0.7, 'confirmed')];

describe('filterProfiles', () => {
  it('фильтрует по статусу и сортирует по убыванию score', () => {
    const r = filterProfiles(data, { status: 'all', query: '', onlySuspicious: false, threshold: 0.6 });
    expect(r.map((p) => p.id)).toEqual([2, 3, 1]);
    expect(filterProfiles(data, { status: 'pending', query: '', onlySuspicious: false, threshold: 0.6 })).toHaveLength(2);
  });
  it('ищет по имени и учитывает порог', () => {
    expect(filterProfiles(data, { status: 'all', query: 'BOT', onlySuspicious: false, threshold: 0.6 })).toHaveLength(2);
    expect(filterProfiles(data, { status: 'all', query: '', onlySuspicious: true, threshold: 0.8 }).map((p) => p.id)).toEqual([2]);
  });
});
