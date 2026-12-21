import { createBrowserRouter } from 'react-router-dom';
import { DashboardPage } from '../features/dashboard';
import { LoginPage, ProtectedRoute } from '../features/auth';
import { ReviewPage } from '../features/review';
import { SettingsPage } from '../features/settings';
import { Layout } from './Layout';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/review', element: <ReviewPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
]);
