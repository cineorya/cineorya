import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Friendship, FriendshipStatus, Prisma } from '@prisma/client';
import { BlocksService } from '../blocks/blocks.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  FriendRequestResponse,
  FriendResponse,
  FriendshipStatusValue,
} from './types';

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

function normalizePair(idA: string, idB: string): [string, string] {
  return idA < idB ? [idA, idB] : [idB, idA];
}

@Injectable()
export class FriendsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly blocks: BlocksService,
  ) {}

  async sendRequest(
    requesterId: string,
    username: string,
  ): Promise<Friendship> {
    const addressee = await this.prisma.user.findUnique({
      where: { username },
    });
    if (!addressee) {
      throw new NotFoundException('User not found');
    }
    if (addressee.id === requesterId) {
      throw new BadRequestException(
        'You cannot send a friend request to yourself',
      );
    }

    const isBlocked = await this.blocks.isBlockedEitherWay(
      requesterId,
      addressee.id,
    );
    if (isBlocked) {
      throw new ForbiddenException(
        'You cannot send a friend request to this user',
      );
    }

    const [userAId, userBId] = normalizePair(requesterId, addressee.id);

    const existing = await this.prisma.friendship.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });

    if (!existing) {
      try {
        return await this.prisma.friendship.create({
          data: {
            requesterId,
            addresseeId: addressee.id,
            userAId,
            userBId,
            status: FriendshipStatus.PENDING,
          },
        });
      } catch (error) {
        // Two concurrent first-time requests between the same pair can both
        // pass the findUnique check above; the unique (userAId, userBId)
        // index is what actually guarantees only one row ever exists —
        // whoever loses this race just re-reads and follows the normal
        // "already exists" branch below.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === UNIQUE_CONSTRAINT_VIOLATION
        ) {
          const winner = await this.prisma.friendship.findUnique({
            where: { userAId_userBId: { userAId, userBId } },
          });
          if (winner) {
            return this.handleExistingFriendship(winner, requesterId, addressee.id);
          }
        }
        throw error;
      }
    }

    return this.handleExistingFriendship(existing, requesterId, addressee.id);
  }

  private async handleExistingFriendship(
    existing: Friendship,
    requesterId: string,
    addresseeId: string,
  ): Promise<Friendship> {
    switch (existing.status) {
      case FriendshipStatus.PENDING:
        if (existing.requesterId === requesterId) {
          throw new ConflictException('Friend request already pending');
        }
        throw new ConflictException(
          'This user already sent you a friend request — check your incoming requests',
        );
      case FriendshipStatus.ACCEPTED:
        throw new ConflictException('You are already friends');
      case FriendshipStatus.REJECTED:
        // A previously rejected request doesn't block trying again — the
        // unique (userAId, userBId) pair still only ever has one row, so a
        // fresh request just resets that same row to PENDING.
        return this.prisma.friendship.update({
          where: { id: existing.id },
          data: {
            requesterId,
            addresseeId,
            status: FriendshipStatus.PENDING,
          },
        });
      default:
        throw new ConflictException('Unexpected friendship state');
    }
  }

  async acceptRequest(userId: string, friendshipId: string): Promise<Friendship> {
    const friendship = await this.getOwnedFriendship(friendshipId, userId, {
      requireAddressee: true,
    });
    if (friendship.status !== FriendshipStatus.PENDING) {
      throw new BadRequestException('This request is not pending');
    }

    return this.prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: FriendshipStatus.ACCEPTED },
    });
  }

  async rejectRequest(userId: string, friendshipId: string): Promise<Friendship> {
    const friendship = await this.getOwnedFriendship(friendshipId, userId, {
      requireAddressee: true,
    });
    if (friendship.status !== FriendshipStatus.PENDING) {
      throw new BadRequestException('This request is not pending');
    }

    return this.prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: FriendshipStatus.REJECTED },
    });
  }

  async removeOrCancel(userId: string, friendshipId: string): Promise<void> {
    const friendship = await this.getOwnedFriendship(friendshipId, userId, {});

    if (
      friendship.status === FriendshipStatus.PENDING &&
      friendship.requesterId !== userId
    ) {
      throw new ForbiddenException(
        'Use reject to respond to an incoming request',
      );
    }

    await this.prisma.friendship.delete({ where: { id: friendshipId } });
  }

  async getFriends(userId: string): Promise<FriendResponse[]> {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      include: {
        requester: {
          select: { id: true, username: true, avatarUrl: true, favoriteGenreIds: true },
        },
        addressee: {
          select: { id: true, username: true, avatarUrl: true, favoriteGenreIds: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return friendships.map((friendship) => {
      const other =
        friendship.requesterId === userId
          ? friendship.addressee
          : friendship.requester;
      return {
        id: friendship.id,
        username: other.username,
        avatarUrl: other.avatarUrl,
        favoriteGenreIds: other.favoriteGenreIds,
        friendsSince: friendship.updatedAt,
      };
    });
  }

  async getIncomingRequests(userId: string): Promise<FriendRequestResponse[]> {
    const requests = await this.prisma.friendship.findMany({
      where: { addresseeId: userId, status: FriendshipStatus.PENDING },
      include: {
        requester: { select: { username: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return requests.map((req) => ({
      id: req.id,
      username: req.requester.username,
      avatarUrl: req.requester.avatarUrl,
      createdAt: req.createdAt,
    }));
  }

  async getOutgoingRequests(userId: string): Promise<FriendRequestResponse[]> {
    const requests = await this.prisma.friendship.findMany({
      where: { requesterId: userId, status: FriendshipStatus.PENDING },
      include: {
        addressee: { select: { username: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return requests.map((req) => ({
      id: req.id,
      username: req.addressee.username,
      avatarUrl: req.addressee.avatarUrl,
      createdAt: req.createdAt,
    }));
  }

  async getFriendshipStatus(
    currentUserId: string,
    otherUsername: string,
  ): Promise<FriendshipStatusValue> {
    const other = await this.prisma.user.findUnique({
      where: { username: otherUsername },
    });
    if (!other) {
      throw new NotFoundException('User not found');
    }
    if (other.id === currentUserId) {
      return 'NONE';
    }

    const [userAId, userBId] = normalizePair(currentUserId, other.id);
    const friendship = await this.prisma.friendship.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });

    if (!friendship || friendship.status === FriendshipStatus.REJECTED) {
      return 'NONE';
    }
    if (friendship.status === FriendshipStatus.ACCEPTED) {
      return 'FRIENDS';
    }
    return friendship.requesterId === currentUserId
      ? 'PENDING_OUTGOING'
      : 'PENDING_INCOMING';
  }

  /** Used by the activity feed to scope it to accepted friends only. */
  async getAcceptedFriendIds(userId: string): Promise<string[]> {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    });

    return friendships.map((f) =>
      f.requesterId === userId ? f.addresseeId : f.requesterId,
    );
  }

  private async getOwnedFriendship(
    friendshipId: string,
    userId: string,
    { requireAddressee }: { requireAddressee?: boolean },
  ): Promise<Friendship> {
    const friendship = await this.prisma.friendship.findUnique({
      where: { id: friendshipId },
    });
    if (!friendship) {
      throw new NotFoundException('Friendship not found');
    }

    const isParty =
      friendship.requesterId === userId || friendship.addresseeId === userId;
    if (!isParty) {
      throw new ForbiddenException('You can only manage your own friendships');
    }

    if (requireAddressee && friendship.addresseeId !== userId) {
      throw new ForbiddenException(
        'Only the addressee can respond to this request',
      );
    }

    return friendship;
  }
}
