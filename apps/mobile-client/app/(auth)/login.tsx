import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginDto } from '@vlr-finance/schemas';
import { useLoginMutation } from '../../src/lib/api';
import { useAppDispatch } from '../../src/store/hooks';
import { setCredentials } from '../../src/store/authSlice';
import { setRefreshToken } from '../../src/lib/secureStorage';

export default function LoginScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginDto) => {
    setError('');
    try {
      const res = await login(data).unwrap();
      await setRefreshToken(res.tokens.refreshToken);
      dispatch(setCredentials({ user: res.user, accessToken: res.tokens.accessToken }));
      router.replace('/portfolio');
    } catch {
      setError('Invalid credentials');
    }
  };

  return (
    <View style={s.container}>
      <Text style={s.title}>VLR Finance</Text>
      <Text style={s.subtitle}>Sign in</Text>
      <TextInput
        style={s.input}
        placeholder="Email"
        placeholderTextColor="#64748b"
        autoCapitalize="none"
        keyboardType="email-address"
        {...register('email')}
      />
      {errors.email && <Text style={s.error}>{errors.email.message}</Text>}
      <TextInput
        style={s.input}
        placeholder="Password"
        placeholderTextColor="#64748b"
        secureTextEntry
        {...register('password')}
      />
      {errors.password && <Text style={s.error}>{errors.password.message}</Text>}
      {!!error && <Text style={s.error}>{error}</Text>}
      <TouchableOpacity style={s.button} onPress={handleSubmit(onSubmit)} disabled={isLoading}>
        <Text style={s.buttonText}>{isLoading ? 'Signing in…' : 'Sign in'}</Text>
      </TouchableOpacity>
      <Link href="/register" style={s.link}>No account? Register</Link>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0f172a' },
  title: { fontSize: 28, fontWeight: '700', color: '#e2e8f0', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 18, color: '#94a3b8', textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: '#1e293b', color: '#e2e8f0', padding: 14, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#334155' },
  button: { backgroundColor: '#3b82f6', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontWeight: '600' },
  error: { color: '#f87171', fontSize: 13, marginBottom: 8 },
  link: { color: '#93c5fd', textAlign: 'center', marginTop: 16 },
});
