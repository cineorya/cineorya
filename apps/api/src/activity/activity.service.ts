import { Injectable } from '@nestjs/common';
import { ActivityType, Prisma } from '@prisma/client';
import { FriendsService } from '../friends/friends.service';
import { PrismaService } from '../prisma/prisma.service';
import { PaginatedFeed } from './types';

const FEED_PAGE_SIZE = 20;

type ActivityWriter = Pick<Prisma.TransactionClient, 'activity'> | PrismaService;

@Injectable()
export class ActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly friends: FriendsService,
  ) {}

  /**
   * Records one activity row. Pass a transaction client (`tx` from
   * `prisma.$transaction(async (tx) => ...)`) when the activity must be
   * written atomically together with the business action that caused it
   * (e.g. creating a Rating); otherwise it defaults to a standalone write.
   */
  record(
    data: {
      userId: string;
      movieId: string;
      type: ActivityType;
      ratingValue?: number;
    },
    client: ActivityWriter = this.prisma,
  ) {
    return client.activity.create({ data });
  }

  async getFriendsFeed(userId: string, page: number): Promise<PaginatedFeed> {
    const friendIds = await this.friends.getAcceptedFriendIds(userId);

    if (friendIds.length === 0) {
      return { page: 1, totalPages: 1, totalResults: 0, results: [] };
    }

    const where = { userId: { in: friendIds } };
    const skip = (page - 1) * FEED_PAGE_SIZE;

    const [activities, totalResults] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        include: {
          user: { select: { username: true, avatarUrl: true } },
          movie: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: FEED_PAGE_SIZE,
      }),
      this.prisma.activity.count({ where }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / FEED_PAGE_SIZE)),
      totalResults,
      results: activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        createdAt: activity.createdAt,
        user: {
          username: activity.user.username,
          avatarUrl: activity.user.avatarUrl,
        },
        title: {
          tmdbId: activity.movie.tmdbId,
          mediaType: activity.movie.mediaType,
          title: activity.movie.title,
          posterPath: activity.movie.posterPath,
        },
        ratingValue: activity.ratingValue,
      })),
    };
  }
}
