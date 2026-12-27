import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectThreshold, setThreshold } from './settingsSlice';

/** Рабочие настройки модерации (менеджер, администратор). Системные — в модуле «Управление». */
export function SettingsPage() {
  const dispatch = useAppDispatch();
  const threshold = useAppSelector(selectThreshold);

  return (
    <section>
      <h1>Настройки модерации</h1>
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
    </section>
  );
}
