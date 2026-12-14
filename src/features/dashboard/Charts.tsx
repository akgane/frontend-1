import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Stats } from '../../core/types';

/** Presenter: только рисует переданные данные. */
export function Charts({ stats }: { stats: Stats }) {
  return (
    <div className="grid-2">
      <div className="card">
        <h2>Распределение оценок модели</h2>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={stats.scoreDistribution}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="range" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" name="Профилей" fill="#4f6ef7" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="card">
        <h2>Подтверждённые фейки по дням</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={stats.dailyDetections}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Line type="monotone" dataKey="count" name="Фейков" stroke="#e5484d" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
