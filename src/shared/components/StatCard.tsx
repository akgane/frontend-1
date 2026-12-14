interface Props {
  label: string;
  value: number | string;
  tone?: 'default' | 'danger' | 'ok';
}

export function StatCard({ label, value, tone = 'default' }: Props) {
  return (
    <div className={`stat-card ${tone}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
    </div>
  );
}
