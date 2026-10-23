import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FriendshipStatus } from '@prisma/client';
import { BlocksService } from '../blocks/blocks.service';
import { PrismaService } from '../prisma/prisma.service';
import { FriendsService } from './friends.service';

const buildUser = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'user-1',
  username: 'jane',
  avatarUrl: null,
  favoriteGenreIds: [],
  ...overrides,
});

const buildFriendship = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'friendship-1',
  requesterId: 'user-1',
  addresseeId: 'user-2',
  userAId: 'user-1',
  userBId: 'user-2',
  status: FriendshipStatus.PENDING,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('FriendsService', () => {
  let service: FriendsService;
  let prisma: {
    user: { findUnique: jest.Mock };
    friendship: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };
  let blocks: { isBlockedEitherWay: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      friendship: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    blocks = { isBlockedEitherWay: jest.fn().mockResolvedValue(false) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: PrismaService, useValue: prisma },
        { provide: BlocksService, useValue: blocks },
      ],
    }).compile();

    service = module.get(FriendsService);
  });

  describe('sendRequest', () => {
    it('throws NotFoundException for an unknown username', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.sendRequest('user-1', 'ghost')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException when sending a request to yourself', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-1' }));

      await expect(service.sendRequest('user-1', 'jane')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws ForbiddenException when either user has blocked the other', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      blocks.isBlockedEitherWay.mockResolvedValue(true);

      await expect(service.sendRequest('user-1', 'jane')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.friendship.create).not.toHaveBeenCalled();
    });

    it('creates a PENDING friendship normalized by (userAId, userBId)', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(null);
      prisma.friendship.create.mockResolvedValue(buildFriendship());

      await service.sendRequest('user-1', 'jane');

      expect(prisma.friendship.create).toHaveBeenCalledWith({
        data: {
          requesterId: 'user-1',
          addresseeId: 'user-2',
          userAId: 'user-1',
          userBId: 'user-2',
          status: FriendshipStatus.PENDING,
        },
      });
    });

    it('normalizes the pair regardless of who the requester is', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'aaa' }));
      prisma.friendship.findUnique.mockResolvedValue(null);
      prisma.friendship.create.mockResolvedValue(buildFriendship());

      await service.sendRequest('zzz', 'jane');

      const call = prisma.friendship.create.mock.calls[0][0];
      expect(call.data.userAId).toBe('aaa');
      expect(call.data.userBId).toBe('zzz');
    });

    it('rejects a duplicate request while already PENDING from the same requester', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-1', addresseeId: 'user-2' }),
      );

      await expect(service.sendRequest('user-1', 'jane')).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.friendship.create).not.toHaveBeenCalled();
    });

    it('reports a clear conflict when the other user already sent a pending request (reverse duplicate)', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      // user-2 already requested user-1: requesterId is the other user.
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-2', addresseeId: 'user-1' }),
      );

      await expect(service.sendRequest('user-1', 'jane')).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.friendship.create).not.toHaveBeenCalled();
    });

    it('does not allow a new request when already ACCEPTED', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ status: FriendshipStatus.ACCEPTED }),
      );

      await expect(service.sendRequest('user-1', 'jane')).rejects.toThrow(
        ConflictException,
      );
    });

    it('allows re-sending after a REJECTED request by resetting the same row to PENDING', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({
          id: 'friendship-1',
          status: FriendshipStatus.REJECTED,
          requesterId: 'user-2',
          addresseeId: 'user-1',
        }),
      );
      prisma.friendship.update.mockResolvedValue(buildFriendship());

      await service.sendRequest('user-1', 'jane');

      expect(prisma.friendship.update).toHaveBeenCalledWith({
        where: { id: 'friendship-1' },
        data: {
          requesterId: 'user-1',
          addresseeId: 'user-2',
          status: FriendshipStatus.PENDING,
        },
      });
      expect(prisma.friendship.create).not.toHaveBeenCalled();
    });
  });

  describe('acceptRequest', () => {
    it('accepts a pending request as the addressee', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ addresseeId: 'user-1', status: FriendshipStatus.PENDING }),
      );
      prisma.friendship.update.mockResolvedValue(
        buildFriendship({ status: FriendshipStatus.ACCEPTED }),
      );

      await service.acceptRequest('user-1', 'friendship-1');

      expect(prisma.friendship.update).toHaveBeenCalledWith({
        where: { id: 'friendship-1' },
        data: { status: FriendshipStatus.ACCEPTED },
      });
    });

    it('throws ForbiddenException when the caller is not the addressee', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-1', addresseeId: 'user-2' }),
      );

      await expect(service.acceptRequest('user-1', 'friendship-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws NotFoundException when the friendship does not exist', async () => {
      prisma.friendship.findUnique.mockResolvedValue(null);

      await expect(service.acceptRequest('user-1', 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException when the request is not pending', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ addresseeId: 'user-1', status: FriendshipStatus.ACCEPTED }),
      );

      await expect(service.acceptRequest('user-1', 'friendship-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('rejectRequest', () => {
    it('rejects a pending request as the addressee', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ addresseeId: 'user-1', status: FriendshipStatus.PENDING }),
      );
      prisma.friendship.update.mockResolvedValue(
        buildFriendship({ status: FriendshipStatus.REJECTED }),
      );

      await service.rejectRequest('user-1', 'friendship-1');

      expect(prisma.friendship.update).toHaveBeenCalledWith({
        where: { id: 'friendship-1' },
        data: { status: FriendshipStatus.REJECTED },
      });
    });

    it('throws ForbiddenException when the caller is not the addressee', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-1', addresseeId: 'user-2' }),
      );

      await expect(service.rejectRequest('user-1', 'friendship-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('getIncomingRequests / getOutgoingRequests', () => {
    it('returns incoming pending requests with requester info', async () => {
      prisma.friendship.findMany.mockResolvedValue([
        {
          ...buildFriendship(),
          requester: { username: 'alex', avatarUrl: null },
        },
      ]);

      const result = await service.getIncomingRequests('user-2');

      expect(prisma.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { addresseeId: 'user-2', status: FriendshipStatus.PENDING },
        }),
      );
      expect(result[0]).toMatchObject({ username: 'alex' });
    });

    it('returns outgoing pending requests with addressee info', async () => {
      prisma.friendship.findMany.mockResolvedValue([
        {
          ...buildFriendship(),
          addressee: { username: 'jane', avatarUrl: null },
        },
      ]);

      const result = await service.getOutgoingRequests('user-1');

      expect(prisma.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { requesterId: 'user-1', status: FriendshipStatus.PENDING },
        }),
      );
      expect(result[0]).toMatchObject({ username: 'jane' });
    });
  });

  describe('getFriends', () => {
    it('returns the other party of each ACCEPTED friendship', async () => {
      prisma.friendship.findMany.mockResolvedValue([
        {
          ...buildFriendship({ status: FriendshipStatus.ACCEPTED }),
          requester: { id: 'user-1', username: 'me', avatarUrl: null, favoriteGenreIds: [] },
          addressee: { id: 'user-2', username: 'jane', avatarUrl: null, favoriteGenreIds: [878] },
        },
      ]);

      const result = await service.getFriends('user-1');

      expect(result[0]).toMatchObject({
        username: 'jane',
        favoriteGenreIds: [878],
        id: 'friendship-1',
      });
    });
  });

  describe('removeOrCancel', () => {
    it('allows the requester to cancel their own outgoing PENDING request', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-1', status: FriendshipStatus.PENDING }),
      );
      prisma.friendship.delete.mockResolvedValue({});

      await service.removeOrCancel('user-1', 'friendship-1');

      expect(prisma.friendship.delete).toHaveBeenCalledWith({
        where: { id: 'friendship-1' },
      });
    });

    it('forbids the addressee from deleting a PENDING request (must reject instead)', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({
          requesterId: 'user-2',
          addresseeId: 'user-1',
          status: FriendshipStatus.PENDING,
        }),
      );

      await expect(service.removeOrCancel('user-1', 'friendship-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.friendship.delete).not.toHaveBeenCalled();
    });

    it('allows either party to remove an ACCEPTED friendship', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({
          requesterId: 'user-2',
          addresseeId: 'user-1',
          status: FriendshipStatus.ACCEPTED,
        }),
      );
      prisma.friendship.delete.mockResolvedValue({});

      await service.removeOrCancel('user-1', 'friendship-1');

      expect(prisma.friendship.delete).toHaveBeenCalled();
    });

    it('throws ForbiddenException for someone who is not part of the friendship', async () => {
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-2', addresseeId: 'user-3' }),
      );

      await expect(service.removeOrCancel('user-1', 'friendship-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws NotFoundException when the friendship does not exist', async () => {
      prisma.friendship.findUnique.mockResolvedValue(null);

      await expect(service.removeOrCancel('user-1', 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getFriendshipStatus', () => {
    it('returns NONE when there is no relationship', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(null);

      const result = await service.getFriendshipStatus('user-1', 'jane');

      expect(result).toBe('NONE');
    });

    it('returns NONE for a previously REJECTED friendship (allows a fresh request)', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ status: FriendshipStatus.REJECTED }),
      );

      const result = await service.getFriendshipStatus('user-1', 'jane');

      expect(result).toBe('NONE');
    });

    it('returns FRIENDS when ACCEPTED', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ status: FriendshipStatus.ACCEPTED }),
      );

      const result = await service.getFriendshipStatus('user-1', 'jane');

      expect(result).toBe('FRIENDS');
    });

    it('returns PENDING_OUTGOING when the current user is the requester', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({ requesterId: 'user-1', status: FriendshipStatus.PENDING }),
      );

      const result = await service.getFriendshipStatus('user-1', 'jane');

      expect(result).toBe('PENDING_OUTGOING');
    });

    it('returns PENDING_INCOMING when the current user is the addressee', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'user-2' }));
      prisma.friendship.findUnique.mockResolvedValue(
        buildFriendship({
          requesterId: 'user-2',
          addresseeId: 'user-1',
          status: FriendshipStatus.PENDING,
        }),
      );

      const result = await service.getFriendshipStatus('user-1', 'jane');

      expect(result).toBe('PENDING_INCOMING');
    });

    it('throws NotFoundException for an unknown username', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getFriendshipStatus('user-1', 'ghost')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getAcceptedFriendIds', () => {
    it('returns the other party id for each accepted friendship', async () => {
      prisma.friendship.findMany.mockResolvedValue([
        { requesterId: 'user-1', addresseeId: 'user-2' },
        { requesterId: 'user-3', addresseeId: 'user-1' },
      ]);

      const result = await service.getAcceptedFriendIds('user-1');

      expect(result).toEqual(['user-2', 'user-3']);
    });
  });
});
