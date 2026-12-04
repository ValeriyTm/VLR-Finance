import { Redirect, Stack } from 'expo-router';
import { useAppSelector } from '../../src/store/hooks';

export default function AppLayout() {
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  if (!isAuthenticated) return <Redirect href="/login" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
