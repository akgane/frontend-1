import type { Profile } from '../../core/types';

interface Props {
  profiles: Profile[];
  threshold: number;
  onDecision: (id: number, status: 'confirmed' | 'rejected') => void;
}

const STATUS_LABEL = { pending: 'Ожидает', confirmed: 'Фейк', rejected: 'Настоящий' } as const;

/** Presenter: таблица профилей. Данных не получает сама и API не знает. */
export function ProfileTable({ profiles, threshold, onDecision }: Props) {
  if (profiles.length === 0) return <p className="muted">Нет профилей по заданным условиям.</p>;
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Профиль</th>
          <th>Возраст, дн.</th>
          <th>Подписчики / подписки</th>
          <th>Постов/день</th>
          <th>Fake score</th>
          <th>Статус</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {profiles.map((p) => (
          <tr key={p.id} className={p.fakeScore >= threshold ? 'suspicious' : ''}>
            <td>{p.username}</td>
            <td>{p.accountAgeDays}</td>
            <td>{p.followers} / {p.following}</td>
            <td>{p.postsPerDay}</td>
            <td>{p.fakeScore.toFixed(2)}</td>
            <td>{STATUS_LABEL[p.status]}</td>
            <td className="actions">
              {p.status === 'pending' && (
                <>
                  <button className="danger" onClick={() => onDecision(p.id, 'confirmed')}>Фейк</button>
                  <button onClick={() => onDecision(p.id, 'rejected')}>Настоящий</button>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
