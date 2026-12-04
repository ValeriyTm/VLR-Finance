import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { TransactionType } from '@vlr-finance/schemas';

import { PortfolioService } from '../portfolio.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { KafkaService } from '../../kafka/kafka.service';

describe('PortfolioService', () => {
  let service: PortfolioService;
  let prisma: { transaction: { create: jest.Mock; findMany: jest.Mock } };
  let redis: { set: jest.Mock };
  let kafka: { publishCDC: jest.Mock };

  beforeEach(() => {
    prisma = {
      transaction: { create: jest.fn(), findMany: jest.fn() },
    };
    redis = { set: jest.fn() };
    kafka = { publishCDC: jest.fn() };
    service = new PortfolioService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
      kafka as unknown as KafkaService,
    );
  });

  describe('createTransaction', () => {
    it('creates a BUY transaction, caches it and publishes CDC', async () => {
      const tx = { id: 'tx1', type: TransactionType.BUY, quantity: 1 };
      prisma.transaction.create.mockResolvedValue(tx as any);
      const res = await service.createTransaction({
        userId: 'u1',
        symbol: 'BTCUSDT',
        type: TransactionType.BUY,
        quantity: 1,
        price: 100,
      } as any);
      expect(res).toBe(tx);
      expect(redis.set).toHaveBeenCalledWith(
        'transaction:tx1',
        JSON.stringify(tx),
        300,
      );
      expect(kafka.publishCDC).toHaveBeenCalledWith({
        event: 'TRANSACTION_CREATED',
        data: tx,
      });
    });

    it('rejects SELL with insufficient holdings', async () => {
      prisma.transaction.findMany.mockResolvedValue([
        { type: TransactionType.BUY, quantity: 1 },
      ] as any);
      await expect(
        service.createTransaction({
          userId: 'u1',
          symbol: 'BTCUSDT',
          type: TransactionType.SELL,
          quantity: 5,
          price: 100,
        } as any),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.transaction.create).not.toHaveBeenCalled();
    });

    it('allows SELL within holdings', async () => {
      prisma.transaction.findMany.mockResolvedValue([
        { type: TransactionType.BUY, quantity: 10 },
        { type: TransactionType.SELL, quantity: 3 },
      ] as any);
      prisma.transaction.create.mockResolvedValue({ id: 'tx2' } as any);
      await service.createTransaction({
        userId: 'u1',
        symbol: 'BTCUSDT',
        type: TransactionType.SELL,
        quantity: 5,
        price: 100,
      } as any);
      expect(prisma.transaction.create).toHaveBeenCalled();
    });
  });

  describe('getHoldings', () => {
    it('sums BUY minus SELL quantities', async () => {
      prisma.transaction.findMany.mockResolvedValue([
        { type: TransactionType.BUY, quantity: 10 },
        { type: TransactionType.BUY, quantity: 5 },
        { type: TransactionType.SELL, quantity: 4 },
      ] as any);
      await expect(service.getHoldings('u1', 'BTCUSDT')).resolves.toBe(11);
    });

    it('returns 0 for no transactions', async () => {
      prisma.transaction.findMany.mockResolvedValue([] as any);
      await expect(service.getHoldings('u1', 'ETHUSDT')).resolves.toBe(0);
    });
  });

  describe('getTransactions', () => {
    it('queries with userId, ordering and pagination', async () => {
      prisma.transaction.findMany.mockResolvedValue([] as any);
      await service.getTransactions('u1', 10, 50);
      expect(prisma.transaction.findMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        orderBy: { timestamp: 'desc' },
        skip: 10,
        take: 50,
      });
    });
  });
});
