import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import { desktopApi } from './desktopApi';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [desktopApi.reducerPath]: desktopApi.reducer,
  },
  middleware: (getDefault) => getDefault().concat(desktopApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
