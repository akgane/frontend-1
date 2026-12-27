import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { api } from '../core/api/apiSlice';
import { adminReducer } from '../features/admin/adminSlice';
import { authReducer } from '../features/auth/authSlice';
import { notificationsReducer } from '../features/notifications';
import { profilesReducer } from '../features/profiles/profilesSlice';
import { settingsReducer } from '../features/settings';
import { createAppListeners } from './listeners';

const rootReducer = combineReducers({
  [api.reducerPath]: api.reducer,
  auth: authReducer,
  settings: settingsReducer,
  notifications: notificationsReducer,
  profiles: profilesReducer,
  admin: adminReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/** Composition root: единственное место, где все фичи собираются вместе. */
export const makeStore = (preloadedState?: Partial<RootState>) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().prepend(createAppListeners().middleware).concat(api.middleware),
  });

export const store = makeStore();
export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
