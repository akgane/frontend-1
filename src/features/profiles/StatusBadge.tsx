import type { ReviewStatus } from '../../core/types';

const LABEL: Record<ReviewStatus, string> = { pending: 'Ожидает', confirmed: 'Фейк', rejected: 'Настоящий' };

export function StatusBadge({ status }: { status: ReviewStatus }) {
  return <span className={`badge ${status}`}>{LABEL[status]}</span>;
}
