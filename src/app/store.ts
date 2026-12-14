import { configureStore } from '@reduxjs/toolkit';
import { api } from '../core/api/apiSlice';
import { authReducer } from '../features/auth';
import { notificationsReducer } from '../features/notifications';
import { settingsReducer } from '../features/settings';

/** Composition root: единственное место, где все фичи собираются вместе. */
export const makeStore = () =>
  configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: authReducer,
      settings: settingsReducer,
      notifications: notificationsReducer,
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });

export const store = makeStore();
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
