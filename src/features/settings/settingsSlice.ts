import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

interface SettingsState {
  /** Порог fakeScore, начиная с которого профиль считается подозрительным */
  threshold: number;
  /** Включает имитацию ошибок сервера (для демонстрации error-состояний) */
  simulateErrors: boolean;
}

const initialState: SettingsState = { threshold: 0.6, simulateErrors: false };

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setThreshold: (s, a: PayloadAction<number>) => {
      s.threshold = a.payload;
    },
    setSimulateErrors: (s, a: PayloadAction<boolean>) => {
      s.simulateErrors = a.payload;
    },
  },
});

export const { setThreshold, setSimulateErrors } = settingsSlice.actions;
export const settingsReducer = settingsSlice.reducer;
export const selectThreshold = (s: { settings: SettingsState }) => s.settings.threshold;
export const selectSimulateErrors = (s: { settings: SettingsState }) => s.settings.simulateErrors;
