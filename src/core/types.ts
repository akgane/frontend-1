import type { Role } from './auth/permissions';

export type ReviewStatus = 'pending' | 'confirmed' | 'rejected';

export interface Profile {
  id: number;
  username: string;
  accountAgeDays: number;
  followers: number;
  following: number;
  postsPerDay: number;
  hasAvatar: boolean;
  /** Оценка ML-модели: вероятность того, что профиль поддельный (0..1) */
  fakeScore: number;
  status: ReviewStatus;
}

export interface Stats {
  total: number;
  pending: number;
  confirmed: number;
  rejected: number;
  /** Гистограмма fakeScore по 5 корзинам */
  scoreDistribution: { range: string; count: number }[];
  /** Количество подтверждённых фейков по дням */
  dailyDetections: { day: string; count: number }[];
}

export interface SessionUser {
  id: number;
  username: string;
  displayName: string;
  role: Role;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: SessionUser;
}

export interface DecisionRequest {
  id: number;
  status: Exclude<ReviewStatus, 'pending'>;
}

/* ---------- Assignment 3: серверный поиск, карточка профиля, аудит, пользователи ---------- */

export type ProfileSort = 'score_desc' | 'score_asc' | 'age_asc' | 'followers_desc';

/** Параметры поиска. Источник истины — query string страницы /profiles. */
export interface ProfileSearchParams {
  q: string;
  status: ReviewStatus | 'all';
  minScore: number;
  sort: ProfileSort;
  page: number;
}

export interface ProfileSearchResult {
  items: Profile[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DecisionEvent {
  id: number;
  profileId: number;
  status: Exclude<ReviewStatus, 'pending'>;
  by: string;
  at: string;
}

export interface ProfileDetail {
  profile: Profile;
  history: DecisionEvent[];
  /** Профили с похожими признаками (для вкладки «Связанные») */
  similar: Pick<Profile, 'id' | 'username' | 'fakeScore' | 'status'>[];
}

export interface UserAccount extends SessionUser {
  active: boolean;
}
