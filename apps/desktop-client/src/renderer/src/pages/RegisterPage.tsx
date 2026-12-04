import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, RegisterDto } from '@vlr-finance/schemas';
import { useRegisterMutation } from '../api/desktopApi';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterDto>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (data: RegisterDto) => {
    setServerError('');
    try {
      await registerUser(data).unwrap();
      navigate('/login');
    } catch {
      setServerError('Registration failed');
    }
  };

  return (
    <div className="auth-page">
      <h1>VLR Finance</h1>
      <h2>Create account</h2>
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
        <div>
          <label>Name (optional)</label>
          <input type="text" {...register('name')} />
        </div>
        {serverError && <p className="error">{serverError}</p>}
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Creating…' : 'Register'}
        </button>
      </form>
      <p>
        Have an account? <Link to="/login">Sign in</Link>
      </p>
    </div>
  );
}
