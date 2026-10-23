import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockedUserResponse } from './types';

/** Friendship rows are stored under a normalized (smaller-id-first) pair —
 * duplicated here (rather than depending on FriendsService) specifically to
 * avoid a circular module dependency, since FriendsService itself needs to
 * ask BlocksService whether a block exists before allowing a friend request. */
function normalizePair(idA: string, idB: string): [string, string] {
  return idA < idB ? [idA, idB] : [idB, idA];
}

@Injectable()
export class BlocksService {
  constructor(private readonly prisma: PrismaService) {}

  async blockUser(blockerId: string, targetUsername: string): Promise<void> {
    const target = await this.prisma.user.findUnique({
      where: { username: targetUsername },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (target.id === blockerId) {
      throw new BadRequestException('You cannot block yourself');
    }

    await this.prisma.block.upsert({
      where: {
        blockerId_blockedId: { blockerId, blockedId: target.id },
      },
      create: { blockerId, blockedId: target.id },
      update: {},
    });

    // Blocking tears down any existing relationship outright — pending,
    // accepted, or previously-rejected, in whichever direction it exists.
    const [userAId, userBId] = normalizePair(blockerId, target.id);
    await this.prisma.friendship.deleteMany({
      where: { userAId, userBId },
    });
  }

  async unblockUser(blockerId: string, targetUsername: string): Promise<void> {
    const target = await this.prisma.user.findUnique({
      where: { username: targetUsername },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.block.deleteMany({
      where: { blockerId, blockedId: target.id },
    });
  }

  async getBlockedUsers(blockerId: string): Promise<BlockedUserResponse[]> {
    const blocks = await this.prisma.block.findMany({
      where: { blockerId },
      include: { blocked: { select: { username: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return blocks.map((block) => ({
      username: block.blocked.username,
      avatarUrl: block.blocked.avatarUrl,
      blockedAt: block.createdAt,
    }));
  }

  /** True if EITHER user has blocked the other — used to forbid new friend
   * requests in either direction once a block exists. */
  async isBlockedEitherWay(userAId: string, userBId: string): Promise<boolean> {
    const block = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: userAId, blockedId: userBId },
          { blockerId: userBId, blockedId: userAId },
        ],
      },
    });
    return !!block;
  }
}
