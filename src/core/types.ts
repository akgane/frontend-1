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

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  username: string;
}

export interface DecisionRequest {
  id: number;
  status: Exclude<ReviewStatus, 'pending'>;
}
