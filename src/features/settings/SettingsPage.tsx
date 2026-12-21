import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectSimulateErrors, selectThreshold, setSimulateErrors, setThreshold } from './settingsSlice';

export function SettingsPage() {
  const dispatch = useAppDispatch();
  const threshold = useAppSelector(selectThreshold);
  const simulateErrors = useAppSelector(selectSimulateErrors);

  return (
    <section>
      <h1>Настройки</h1>
      <label className="field">
        Порог подозрительности: <strong>{threshold.toFixed(2)}</strong>
        <input
          type="range"
          min={0.3}
          max={0.9}
          step={0.05}
          value={threshold}
          onChange={(e) => dispatch(setThreshold(Number(e.target.value)))}
        />
      </label>
      <label className="field row">
        <input
          type="checkbox"
          checked={simulateErrors}
          onChange={(e) => dispatch(setSimulateErrors(e.target.checked))}
        />
        Имитировать ошибки сервера (для демонстрации)
      </label>
    </section>
  );
}
