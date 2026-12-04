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
import { registerSchema, RegisterDto } from '@vlr-finance/schemas';
import { useRegisterMutation } from '../../src/lib/api';

export default function RegisterScreen() {
  const router = useRouter();
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterDto>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterDto) => {
    setError('');
    try {
      await registerUser(data).unwrap();
      router.replace('/login');
    } catch {
      setError('Registration failed');
    }
  };

  return (
    <View style={s.container}>
      <Text style={s.title}>Create account</Text>
      <TextInput style={s.input} placeholder="Email" placeholderTextColor="#64748b" autoCapitalize="none" keyboardType="email-address" {...register('email')} />
      {errors.email && <Text style={s.error}>{errors.email.message}</Text>}
      <TextInput style={s.input} placeholder="Password" placeholderTextColor="#64748b" secureTextEntry {...register('password')} />
      {errors.password && <Text style={s.error}>{errors.password.message}</Text>}
      <TextInput style={s.input} placeholder="Name (optional)" placeholderTextColor="#64748b" {...register('name')} />
      {!!error && <Text style={s.error}>{error}</Text>}
      <TouchableOpacity style={s.button} onPress={handleSubmit(onSubmit)} disabled={isLoading}>
        <Text style={s.buttonText}>{isLoading ? 'Creating…' : 'Register'}</Text>
      </TouchableOpacity>
      <Link href="/login" style={s.link}>Have an account? Sign in</Link>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0f172a' },
  title: { fontSize: 24, fontWeight: '700', color: '#e2e8f0', textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: '#1e293b', color: '#e2e8f0', padding: 14, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#334155' },
  button: { backgroundColor: '#3b82f6', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontWeight: '600' },
  error: { color: '#f87171', fontSize: 13, marginBottom: 8 },
  link: { color: '#93c5fd', textAlign: 'center', marginTop: 16 },
});
