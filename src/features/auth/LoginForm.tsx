import { useState } from 'react';
import type { FormEvent } from 'react';

interface Props {
  isLoading: boolean;
  errorMessage?: string;
  onSubmit: (username: string, password: string) => void;
}

/** Presenter: только отображение и локальное состояние полей, без бизнес-логики. */
export function LoginForm({ isLoading, errorMessage, onSubmit }: Props) {
  const [username, setUsername] = useState('manager');
  const [password, setPassword] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(username, password);
  };

  return (
    <form className="card login" onSubmit={submit}>
      <h1>FakeGuard</h1>
      <p className="muted">Демо-учётные записи (пароль 1234):</p>
      <ul className="muted demo-users">
        <li><code>admin</code> — администратор</li>
        <li><code>manager</code> — менеджер</li>
        <li><code>user</code> — пользователь</li>
      </ul>
      <label className="field">
        Логин
        <input value={username} onChange={(e) => setUsername(e.target.value)} />
      </label>
      <label className="field">
        Пароль
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {errorMessage && <p role="alert" className="error-text">{errorMessage}</p>}
      <button type="submit" disabled={isLoading}>{isLoading ? 'Вход…' : 'Войти'}</button>
    </form>
  );
}
