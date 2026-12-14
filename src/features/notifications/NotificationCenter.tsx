import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { dismiss, selectNotifications } from './notificationsSlice';
import type { Notification } from './notificationsSlice';

function Toast({ n, onClose }: { n: Notification; onClose: () => void }) {
  useEffect(() => {
    const id = setTimeout(onClose, 4000);
    return () => clearTimeout(id);
  }, [onClose]);
  return (
    <div className={`toast ${n.type}`} role="status">
      {n.text}
      <button aria-label="Закрыть" onClick={onClose}>×</button>
    </div>
  );
}

export function NotificationCenter() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectNotifications);
  return (
    <div className="toasts">
      {items.map((n) => (
        <Toast key={n.id} n={n} onClose={() => dispatch(dismiss(n.id))} />
      ))}
    </div>
  );
}
