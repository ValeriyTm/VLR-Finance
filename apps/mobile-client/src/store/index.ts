import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import { mobileApi } from '../lib/api';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [mobileApi.reducerPath]: mobileApi.reducer,
  },
  middleware: (gDM) => gDM().concat(mobileApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
