import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { selectIsAuthenticated } from './authSlice';

export function ProtectedRoute() {
  const isAuth = useAppSelector(selectIsAuthenticated);
  const location = useLocation();
  if (!isAuth) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <Outlet />;
}
