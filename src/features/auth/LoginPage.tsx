import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { selectIsAuthenticated, useLoginMutation } from './authSlice';
import { LoginForm } from './LoginForm';

/** Container: связывает presenter с данными и маршрутизацией. */
export function LoginPage() {
  const [login, { isLoading, error }] = useLoginMutation();
  const isAuth = useAppSelector(selectIsAuthenticated);
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (isAuth) return <Navigate to={from} replace />;

  return (
    <LoginForm
      isLoading={isLoading}
      errorMessage={error && 'message' in error ? (error as { message: string }).message : undefined}
      onSubmit={(username, password) => void login({ username, password })}
    />
  );
}
