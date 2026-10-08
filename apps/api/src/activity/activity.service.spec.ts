import { Test, TestingModule } from '@nestjs/testing';
import { ActivityType, MediaType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FriendsService } from '../friends/friends.service';
import { ActivityService } from './activity.service';

const buildActivity = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'activity-1',
  userId: 'friend-1',
  movieId: 'movie-1',
  type: ActivityType.RATED_TITLE,
  ratingValue: 9,
  createdAt: new Date(),
  user: { username: 'alex', avatarUrl: null },
  movie: {
    tmdbId: 157336,
    mediaType: MediaType.MOVIE,
    title: 'Interstellar',
    posterPath: 'https://image.tmdb.org/t/p/w500/poster.jpg',
  },
  ...overrides,
});

describe('ActivityService', () => {
  let service: ActivityService;
  let prisma: {
    activity: { create: jest.Mock; findMany: jest.Mock; count: jest.Mock };
  };
  let friends: { getAcceptedFriendIds: jest.Mock };

  beforeEach(async () => {
    prisma = {
      activity: { create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    };
    friends = { getAcceptedFriendIds: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityService,
        { provide: PrismaService, useValue: prisma },
        { provide: FriendsService, useValue: friends },
      ],
    }).compile();

    service = module.get(ActivityService);
  });

  describe('record', () => {
    it('writes an activity row via the default prisma client', async () => {
      prisma.activity.create.mockResolvedValue(buildActivity());

      await service.record({
        userId: 'user-1',
        movieId: 'movie-1',
        type: ActivityType.RATED_TITLE,
        ratingValue: 9,
      });

      expect(prisma.activity.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          movieId: 'movie-1',
          type: ActivityType.RATED_TITLE,
          ratingValue: 9,
        },
      });
    });

    it('writes through a provided transaction client instead of the default one', async () => {
      const txActivityCreate = jest.fn().mockResolvedValue(buildActivity());
      const tx = { activity: { create: txActivityCreate } } as never;

      await service.record(
        { userId: 'user-1', movieId: 'movie-1', type: ActivityType.ADDED_TO_WATCHLIST },
        tx,
      );

      expect(txActivityCreate).toHaveBeenCalled();
      expect(prisma.activity.create).not.toHaveBeenCalled();
    });
  });

  describe('getFriendsFeed', () => {
    it('returns an empty feed when the user has no accepted friends', async () => {
      friends.getAcceptedFriendIds.mockResolvedValue([]);

      const result = await service.getFriendsFeed('user-1', 1);

      expect(result).toEqual({
        page: 1,
        totalPages: 1,
        totalResults: 0,
        results: [],
      });
      expect(prisma.activity.findMany).not.toHaveBeenCalled();
    });

    it('scopes the feed query to accepted friend ids only', async () => {
      friends.getAcceptedFriendIds.mockResolvedValue(['friend-1', 'friend-2']);
      prisma.activity.findMany.mockResolvedValue([]);
      prisma.activity.count.mockResolvedValue(0);

      await service.getFriendsFeed('user-1', 1);

      expect(prisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: { in: ['friend-1', 'friend-2'] } },
          orderBy: { createdAt: 'desc' },
        }),
      );
    });

    it('maps activities to feed items with movie and user info', async () => {
      friends.getAcceptedFriendIds.mockResolvedValue(['friend-1']);
      prisma.activity.findMany.mockResolvedValue([buildActivity()]);
      prisma.activity.count.mockResolvedValue(1);

      const result = await service.getFriendsFeed('user-1', 1);

      expect(result.results[0]).toMatchObject({
        id: 'activity-1',
        type: ActivityType.RATED_TITLE,
        user: { username: 'alex' },
        title: { tmdbId: 157336, title: 'Interstellar' },
        ratingValue: 9,
      });
    });

    it('paginates using page/totalPages/totalResults', async () => {
      friends.getAcceptedFriendIds.mockResolvedValue(['friend-1']);
      prisma.activity.findMany.mockResolvedValue([buildActivity()]);
      prisma.activity.count.mockResolvedValue(45);

      const result = await service.getFriendsFeed('user-1', 2);

      expect(result.page).toBe(2);
      expect(result.totalPages).toBe(3);
      expect(result.totalResults).toBe(45);
      expect(prisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 20 }),
      );
    });
  });
});
