import { Navigate, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { login, selectAuthError, selectAuthStatus, selectIsAuthenticated } from './authSlice';
import { LoginForm } from './LoginForm';

/** Container: связывает presenter с данными и маршрутизацией. */
export function LoginPage() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectAuthStatus);
  const error = useAppSelector(selectAuthError);
  const isAuth = useAppSelector(selectIsAuthenticated);
  const location = useLocation();
  // Адрес, с которого пользователя перенаправили (вместе с query string фильтров)
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (isAuth) return <Navigate to={from} replace />;

  return (
    <LoginForm
      isLoading={status === 'loading'}
      errorMessage={error ?? undefined}
      onSubmit={(username, password) => void dispatch(login({ username, password }))}
    />
  );
}
