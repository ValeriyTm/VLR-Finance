import { Redirect, Stack } from 'expo-router';
import { useAppSelector } from '../../src/store/hooks';

export default function AuthLayout() {
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  if (isAuthenticated) return <Redirect href="/portfolio" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
