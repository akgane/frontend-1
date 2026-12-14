import type { Profile, ReviewStatus } from '../../core/types';

/** Чистая бизнес-логика фильтрации: легко тестируется отдельно от UI. */
export function filterProfiles(
  profiles: Profile[],
  opts: { status: ReviewStatus | 'all'; query: string; onlySuspicious: boolean; threshold: number },
): Profile[] {
  const q = opts.query.trim().toLowerCase();
  return profiles
    .filter((p) => opts.status === 'all' || p.status === opts.status)
    .filter((p) => !q || p.username.toLowerCase().includes(q))
    .filter((p) => !opts.onlySuspicious || p.fakeScore >= opts.threshold)
    .sort((a, b) => b.fakeScore - a.fakeScore);
}
