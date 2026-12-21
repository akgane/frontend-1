import { createSlice, nanoid } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export interface Notification {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: [] as Notification[],
  reducers: {
    notify: {
      reducer: (s, a: PayloadAction<Notification>) => {
        s.push(a.payload);
        if (s.length > 4) s.shift();
      },
      prepare: (type: Notification['type'], text: string) => ({
        payload: { id: nanoid(), type, text },
      }),
    },
    dismiss: (s, a: PayloadAction<string>) => s.filter((n) => n.id !== a.payload),
  },
});

export const { notify, dismiss } = notificationsSlice.actions;
export const notificationsReducer = notificationsSlice.reducer;
export const selectNotifications = (s: { notifications: Notification[] }) => s.notifications;
