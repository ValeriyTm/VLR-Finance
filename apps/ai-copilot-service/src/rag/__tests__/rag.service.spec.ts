import { describe, it, expect, jest, beforeEach } from '@jest/globals';

import { RAGService } from '../rag.service';
import { PrismaService } from '../../prisma/prisma.service';
import { OllamaService } from '../../ollama/ollama.service';

describe('RAGService', () => {
  let service: RAGService;
  let prisma: { document: { create: jest.Mock; findMany: jest.Mock } };
  let ollama: { embed: jest.Mock };

  beforeEach(() => {
    prisma = {
      document: { create: jest.fn(), findMany: jest.fn() },
    };
    ollama = { embed: jest.fn(async () => [0.1, 0.2, 0.3]) };
    service = new RAGService(
      prisma as unknown as PrismaService,
      ollama as unknown as OllamaService,
    );
  });

  describe('addDocument', () => {
    it('embeds content and stores document', async () => {
      prisma.document.create.mockResolvedValue({ id: 'd1' } as any);
      const res = await service.addDocument('u1', 'notes.txt', 'hello world');
      expect(ollama.embed).toHaveBeenCalledWith('hello world');
      const arg = prisma.document.create.mock.calls[0][0] as any;
      expect(arg.data.userId).toBe('u1');
      expect(arg.data.filename).toBe('notes.txt');
      expect(arg.data.embedding).toEqual([0.1, 0.2, 0.3]);
      expect(res).toEqual({ id: 'd1' });
    });
  });

  describe('search', () => {
    it('embeds query and returns topK user documents', async () => {
      prisma.document.findMany.mockResolvedValue([{ id: 'd1' }] as any);
      const res = await service.search('u1', 'find me', 3);
      expect(ollama.embed).toHaveBeenCalledWith('find me');
      expect(prisma.document.findMany).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        take: 3,
        orderBy: { createdAt: 'desc' },
      });
      expect(res).toEqual([{ id: 'd1' }]);
    });

    it('defaults topK to 5', async () => {
      prisma.document.findMany.mockResolvedValue([] as any);
      await service.search('u1', 'q');
      expect(prisma.document.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });
  });
});
