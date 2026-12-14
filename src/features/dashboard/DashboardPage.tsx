import { AsyncBoundary } from '../../shared/components/AsyncBoundary';
import { StatCard } from '../../shared/components/StatCard';
import { Charts } from './Charts';
import { useGetStatsQuery } from './dashboardApi';

/** Container: получает данные, обрабатывает состояния, делегирует отображение. */
export function DashboardPage() {
  const { data, isLoading, error, refetch } = useGetStatsQuery();
  return (
    <section>
      <h1>Дашборд</h1>
      <AsyncBoundary isLoading={isLoading} error={error as { message?: string } | undefined} onRetry={refetch}>
        {data && (
          <>
            <div className="stats-row">
              <StatCard label="Всего профилей" value={data.total} />
              <StatCard label="Ожидают проверки" value={data.pending} />
              <StatCard label="Подтверждены как фейк" value={data.confirmed} tone="danger" />
              <StatCard label="Признаны настоящими" value={data.rejected} tone="ok" />
            </div>
            <Charts stats={data} />
          </>
        )}
      </AsyncBoundary>
    </section>
  );
}
