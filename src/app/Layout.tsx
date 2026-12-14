import { NavLink, Outlet } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './hooks';
import { loggedOut, selectUsername } from '../features/auth';
import { NotificationCenter } from '../features/notifications';
import { api } from '../core/api/apiSlice';

export function Layout() {
  const dispatch = useAppDispatch();
  const username = useAppSelector(selectUsername);

  const logout = () => {
    dispatch(loggedOut());
    dispatch(api.util.resetApiState());
  };

  return (
    <div className="shell">
      <header className="topbar">
        <strong>FakeGuard</strong>
        <nav>
          <NavLink to="/" end>Дашборд</NavLink>
          <NavLink to="/review">Проверка</NavLink>
          <NavLink to="/settings">Настройки</NavLink>
        </nav>
        <span className="spacer" />
        <span className="muted">{username}</span>
        <button onClick={logout}>Выйти</button>
      </header>
      <main>
        <Outlet />
      </main>
      <NotificationCenter />
    </div>
  );
}
