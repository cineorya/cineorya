import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { BlocksService } from './blocks.service';

const buildUser = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'user-2',
  username: 'jane',
  avatarUrl: null,
  ...overrides,
});

describe('BlocksService', () => {
  let service: BlocksService;
  let prisma: {
    user: { findUnique: jest.Mock };
    block: {
      upsert: jest.Mock;
      deleteMany: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    friendship: { deleteMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      block: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      friendship: { deleteMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [BlocksService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(BlocksService);
  });

  describe('blockUser', () => {
    it('throws NotFoundException for an unknown username', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.blockUser('user-1', 'ghost')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException when blocking yourself', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-1' }));

      await expect(service.blockUser('user-1', 'jane')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('creates the block row and tears down any existing friendship', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.block.upsert.mockResolvedValue({});
      prisma.friendship.deleteMany.mockResolvedValue({ count: 1 });

      await service.blockUser('user-1', 'jane');

      expect(prisma.block.upsert).toHaveBeenCalledWith({
        where: { blockerId_blockedId: { blockerId: 'user-1', blockedId: 'user-2' } },
        create: { blockerId: 'user-1', blockedId: 'user-2' },
        update: {},
      });
      expect(prisma.friendship.deleteMany).toHaveBeenCalledWith({
        where: { userAId: 'user-1', userBId: 'user-2' },
      });
    });
  });

  describe('unblockUser', () => {
    it('throws NotFoundException for an unknown username', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.unblockUser('user-1', 'ghost')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('removes the block row', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.block.deleteMany.mockResolvedValue({ count: 1 });

      await service.unblockUser('user-1', 'jane');

      expect(prisma.block.deleteMany).toHaveBeenCalledWith({
        where: { blockerId: 'user-1', blockedId: 'user-2' },
      });
    });
  });

  describe('getBlockedUsers', () => {
    it('maps blocked users with when they were blocked', async () => {
      const blockedAt = new Date();
      prisma.block.findMany.mockResolvedValue([
        {
          createdAt: blockedAt,
          blocked: { username: 'jane', avatarUrl: null },
        },
      ]);

      const result = await service.getBlockedUsers('user-1');

      expect(result).toEqual([
        { username: 'jane', avatarUrl: null, blockedAt },
      ]);
    });
  });

  describe('isBlockedEitherWay', () => {
    it('returns true when a block exists in either direction', async () => {
      prisma.block.findFirst.mockResolvedValue({ id: 'block-1' });

      const result = await service.isBlockedEitherWay('user-1', 'user-2');

      expect(result).toBe(true);
      expect(prisma.block.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [
            { blockerId: 'user-1', blockedId: 'user-2' },
            { blockerId: 'user-2', blockedId: 'user-1' },
          ],
        },
      });
    });

    it('returns false when no block exists', async () => {
      prisma.block.findFirst.mockResolvedValue(null);

      const result = await service.isBlockedEitherWay('user-1', 'user-2');

      expect(result).toBe(false);
    });
  });
});
