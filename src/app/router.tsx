import { createBrowserRouter } from 'react-router-dom';
import { LoginPage, ProtectedRoute } from '../features/auth';
import { Layout } from './Layout';
import { DashboardPage, ReviewPage, SettingsPage } from './lazyPages';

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
