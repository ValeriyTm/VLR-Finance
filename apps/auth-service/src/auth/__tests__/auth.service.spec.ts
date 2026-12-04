import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';

jest.mock('@prisma/client', () => ({
  UserRole: { USER: 'USER', PREMIUM: 'PREMIUM', ADMIN: 'ADMIN' },
}));

import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';
import { SessionsService } from '../../sessions/sessions.service';
import { JwtService } from '@nestjs/jwt';

const USER = {
  id: 'user-1',
  email: 'a@b.com',
  name: 'Ann',
  role: 'USER',
  password: 'hashed',
};

describe('AuthService', () => {
  let service: AuthService;
  let users: jest.Mocked<UsersService>;
  let sessions: jest.Mocked<SessionsService>;
  let jwt: jest.Mocked<JwtService>;

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'access-secret';
    process.env.JWT_REFRESH_SECRET = 'refresh-secret';

    users = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      verifyPassword: jest.fn(),
    } as any;
    sessions = {
      create: jest.fn(),
      findByRefreshToken: jest.fn(),
      rotateToken: jest.fn(),
      deleteByRefreshToken: jest.fn(),
      revokeAllUserSessions: jest.fn(),
    } as any;
    jwt = {
      sign: jest.fn((p: any) => `signed-${p.sub}`),
      verify: jest.fn(),
    } as any;

    service = new AuthService(users, sessions, jwt);
  });

  describe('register', () => {
    it('creates user, session and returns tokens', async () => {
      users.create.mockResolvedValue(USER as any);
      const res = await service.register({
        email: 'a@b.com',
        password: 'password123',
      });
      expect(res.user.email).toBe('a@b.com');
      expect(res.tokens.accessToken).toBeTruthy();
      expect(res.tokens.refreshToken).toBeTruthy();
      expect(sessions.create).toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('rejects unknown email', async () => {
      users.findByEmail.mockResolvedValue(null as any);
      await expect(
        service.login({ email: 'x@x.com', password: 'p' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects wrong password', async () => {
      users.findByEmail.mockResolvedValue(USER as any);
      users.verifyPassword.mockResolvedValue(false as any);
      await expect(
        service.login({ email: 'a@b.com', password: 'bad' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('returns user and tokens on success', async () => {
      users.findByEmail.mockResolvedValue(USER as any);
      users.verifyPassword.mockResolvedValue(true as any);
      const res = await service.login({ email: 'a@b.com', password: 'ok' });
      expect(res.user.id).toBe('user-1');
      expect(res.tokens.accessToken).toContain('user-1');
      expect(sessions.create).toHaveBeenCalled();
    });
  });

  describe('refreshTokens', () => {
    const payload = {
      sub: 'user-1',
      jti: 'j',
      family: 'f',
      nonce: 'n',
      iat: 1,
      exp: Date.now() / 1000 + 1000,
    };

    it('rotates tokens for a valid session', async () => {
      jwt.verify.mockReturnValue(payload as any);
      sessions.findByRefreshToken.mockResolvedValue({
        id: 's1',
        rotationAt: null,
        user: { role: 'USER' },
      } as any);
      const tokens = await service.refreshTokens('rt');
      expect(tokens.accessToken).toBeTruthy();
      expect(sessions.rotateToken).toHaveBeenCalledWith('s1', expect.any(String));
    });

    it('revokes all sessions when refresh token session is missing (breach)', async () => {
      jwt.verify.mockReturnValue(payload as any);
      sessions.findByRefreshToken.mockResolvedValue(null as any);
      await expect(service.refreshTokens('rt')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(sessions.revokeAllUserSessions).toHaveBeenCalledWith('user-1');
    });

    it('revokes all sessions on token reuse within rotation window', async () => {
      jwt.verify.mockReturnValue(payload as any);
      sessions.findByRefreshToken.mockResolvedValue({
        id: 's1',
        rotationAt: new Date(), // just rotated
        user: { role: 'USER' },
      } as any);
      await expect(service.refreshTokens('rt')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(sessions.revokeAllUserSessions).toHaveBeenCalledWith('user-1');
    });

    it('rejects invalid refresh token', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('bad');
      });
      await expect(service.refreshTokens('bad')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('logout / logoutAll', () => {
    it('logout deletes session by refresh token', async () => {
      await service.logout('rt');
      expect(sessions.deleteByRefreshToken).toHaveBeenCalledWith('rt');
    });

    it('logoutAll revokes all user sessions', async () => {
      await service.logoutAll('user-1');
      expect(sessions.revokeAllUserSessions).toHaveBeenCalledWith('user-1');
    });
  });

  describe('validateAccessToken', () => {
    it('returns payload for valid token', async () => {
      const payload = { sub: 'u', jti: 'j', role: 'USER', iat: 1, exp: 2 };
      jwt.verify.mockReturnValue(payload as any);
      await expect(service.validateAccessToken('at')).resolves.toEqual(payload);
    });

    it('throws UnauthorizedException for invalid token', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('bad');
      });
      await expect(service.validateAccessToken('bad')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });
});
