import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { ConflictException, NotFoundException } from '@nestjs/common';

jest.mock('@prisma/client', () => ({
  UserRole: { USER: 'USER', PREMIUM: 'PREMIUM', ADMIN: 'ADMIN' },
}));
jest.mock('argon2', () => ({
  hash: jest.fn(async () => 'hashed-password'),
  verify: jest.fn(async () => true),
  argon2id: 2,
}));

import { UsersService } from '../users.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: { findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    };
    service = new UsersService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('throws ConflictException for existing email', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'x' } as any);
      await expect(
        service.create({ email: 'a@b.com', password: 'password123' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('hashes password and creates user with USER role', async () => {
      prisma.user.findUnique.mockResolvedValue(null as any);
      prisma.user.create.mockResolvedValue({ id: 'u1' } as any);
      const res = await service.create({
        email: 'a@b.com',
        password: 'password123',
        name: 'Ann',
      });
      expect(res).toEqual({ id: 'u1' });
      const arg = prisma.user.create.mock.calls[0][0] as any;
      expect(arg.data.password).toBe('hashed-password');
      expect(arg.data.role).toBe('USER');
      expect(arg.data.email).toBe('a@b.com');
    });
  });

  describe('findById', () => {
    it('returns user when found', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1' } as any);
      await expect(service.findById('u1')).resolves.toEqual({ id: 'u1' });
    });

    it('throws NotFoundException when missing', async () => {
      prisma.user.findUnique.mockResolvedValue(null as any);
      await expect(service.findById('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findByEmail', () => {
    it('returns null when missing', async () => {
      prisma.user.findUnique.mockResolvedValue(null as any);
      await expect(service.findByEmail('x@x.com')).resolves.toBeNull();
    });
  });

  describe('verifyPassword', () => {
    it('delegates to argon2.verify', async () => {
      const argon2 = await import('argon2');
      await expect(service.verifyPassword('plain', 'hash')).resolves.toBe(true);
      expect(argon2.verify).toHaveBeenCalledWith('hash', 'plain');
    });
  });
});
