import { createBrowserRouter } from 'react-router-dom';
import { createRoutes } from './routes';
import { store } from './store';

export const router = createBrowserRouter(createRoutes(store));
