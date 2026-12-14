import type { ReactNode } from 'react';

interface Props {
  isLoading: boolean;
  error?: { message?: string } | null;
  onRetry?: () => void;
  children: ReactNode;
}

/** Единое место обработки состояний loading / error для всех фич. */
export function AsyncBoundary({ isLoading, error, onRetry, children }: Props) {
  if (isLoading) return <p role="status" className="muted">Загрузка…</p>;
  if (error) {
    return (
      <div role="alert" className="error-box">
        <p>{error.message ?? 'Не удалось загрузить данные'}</p>
        {onRetry && <button onClick={onRetry}>Повторить</button>}
      </div>
    );
  }
  return <>{children}</>;
}
