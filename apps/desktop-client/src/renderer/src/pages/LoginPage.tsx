import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginDto } from '@vlr-finance/schemas';
import { useLoginMutation } from '../api/desktopApi';
import { useAppDispatch } from '../store/hooks';
import { setCredentials } from '../store/authSlice';

export default function LoginPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [login, { isLoading, error }] = useLoginMutation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginDto>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginDto) => {
    setServerError('');
    try {
      const res = await login(data).unwrap();
      await window.desktop?.auth.storeRefreshToken(res.tokens.refreshToken);
      dispatch(setCredentials({ user: res.user, accessToken: res.tokens.accessToken }));
      navigate('/portfolio');
    } catch (e) {
      setServerError('Invalid credentials');
    }
  };

  return (
    <div className="auth-page">
      <h1>VLR Finance</h1>
      <h2>Sign in</h2>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div>
          <label>Email</label>
          <input type="email" {...register('email')} />
          {errors.email && <p className="error">{errors.email.message}</p>}
        </div>
        <div>
          <label>Password</label>
          <input type="password" {...register('password')} />
          {errors.password && <p className="error">{errors.password.message}</p>}
        </div>
        {(serverError || error) && <p className="error">{serverError || 'Login failed'}</p>}
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p>
        No account? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}
