import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MediaType, NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

const buildNotification = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'notification-1',
  userId: 'user-1',
  actorId: 'actor-1',
  movieId: 'movie-1',
  type: NotificationType.FRIEND_REQUEST,
  ratingValue: null,
  isRead: false,
  createdAt: new Date(),
  actor: { username: 'jane', avatarUrl: null },
  movie: {
    tmdbId: 157336,
    mediaType: MediaType.MOVIE,
    title: 'Interstellar',
    posterPath: 'https://image.tmdb.org/t/p/w500/poster.jpg',
  },
  ...overrides,
});

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: {
    notification: {
      create: jest.Mock;
      createMany: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      notification: {
        create: jest.fn(),
        createMany: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(NotificationsService);
  });

  describe('createFriendRequestNotification', () => {
    it('creates a FRIEND_REQUEST notification for the recipient', async () => {
      prisma.notification.create.mockResolvedValue(buildNotification());

      await service.createFriendRequestNotification('user-2', 'user-1');

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-2',
          actorId: 'user-1',
          type: NotificationType.FRIEND_REQUEST,
        },
      });
    });
  });

  describe('createFriendRequestAcceptedNotification', () => {
    it('creates a FRIEND_REQUEST_ACCEPTED notification for the original requester', async () => {
      prisma.notification.create.mockResolvedValue(buildNotification());

      await service.createFriendRequestAcceptedNotification('user-1', 'user-2');

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          actorId: 'user-2',
          type: NotificationType.FRIEND_REQUEST_ACCEPTED,
        },
      });
    });
  });

  describe('markFriendRequestNotificationsRead', () => {
    it('marks only the unread FRIEND_REQUEST notifications from that sender as read', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 1 });

      await service.markFriendRequestNotificationsRead('recipient-1', 'sender-1');

      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'recipient-1',
          actorId: 'sender-1',
          type: NotificationType.FRIEND_REQUEST,
          isRead: false,
        },
        data: { isRead: true },
      });
    });
  });

  describe('notifyFriendsOfRating', () => {
    it('creates one FRIEND_RATED_TITLE notification per accepted friend', async () => {
      await service.notifyFriendsOfRating(
        ['friend-1', 'friend-2'],
        'actor-1',
        'movie-1',
        9,
      );

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: 'friend-1',
            actorId: 'actor-1',
            movieId: 'movie-1',
            ratingValue: 9,
            type: NotificationType.FRIEND_RATED_TITLE,
          },
          {
            userId: 'friend-2',
            actorId: 'actor-1',
            movieId: 'movie-1',
            ratingValue: 9,
            type: NotificationType.FRIEND_RATED_TITLE,
          },
        ],
      });
    });

    it('does nothing when there are no friends (no error, no query)', async () => {
      await service.notifyFriendsOfRating([], 'actor-1', 'movie-1', 9);

      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });
  });

  describe('notifyFriendsOfWatched', () => {
    it('creates one FRIEND_WATCHED_TITLE notification per accepted friend', async () => {
      await service.notifyFriendsOfWatched(['friend-1'], 'actor-1', 'movie-1');

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: 'friend-1',
            actorId: 'actor-1',
            movieId: 'movie-1',
            type: NotificationType.FRIEND_WATCHED_TITLE,
          },
        ],
      });
    });

    it('does nothing when there are no friends', async () => {
      await service.notifyFriendsOfWatched([], 'actor-1', 'movie-1');

      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });
  });

  describe('getNotifications', () => {
    it('returns only the current user notifications, newest first', async () => {
      prisma.notification.findMany.mockResolvedValue([buildNotification()]);
      prisma.notification.count.mockResolvedValue(1);

      const result = await service.getNotifications('user-1', 1);

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result.results[0]).toMatchObject({
        id: 'notification-1',
        type: NotificationType.FRIEND_REQUEST,
        actor: { username: 'jane' },
        title: { tmdbId: 157336, title: 'Interstellar' },
      });
    });

    it('maps a notification with no actor/movie to null fields', async () => {
      prisma.notification.findMany.mockResolvedValue([
        buildNotification({ actor: null, movie: null }),
      ]);
      prisma.notification.count.mockResolvedValue(1);

      const result = await service.getNotifications('user-1', 1);

      expect(result.results[0].actor).toBeNull();
      expect(result.results[0].title).toBeNull();
    });

    it('paginates using page/totalPages/totalResults', async () => {
      prisma.notification.findMany.mockResolvedValue([buildNotification()]);
      prisma.notification.count.mockResolvedValue(45);

      const result = await service.getNotifications('user-1', 2);

      expect(result.page).toBe(2);
      expect(result.totalPages).toBe(3);
      expect(result.totalResults).toBe(45);
      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 20 }),
      );
    });
  });

  describe('getUnreadCount', () => {
    it('counts only unread notifications for the current user', async () => {
      prisma.notification.count.mockResolvedValue(4);

      const result = await service.getUnreadCount('user-1');

      expect(result).toBe(4);
      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
      });
    });
  });

  describe('markRead', () => {
    it('marks the owned notification as read', async () => {
      prisma.notification.findUnique.mockResolvedValue(buildNotification({ isRead: false }));

      await service.markRead('user-1', 'notification-1');

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-1' },
        data: { isRead: true },
      });
    });

    it('is a no-op when already read', async () => {
      prisma.notification.findUnique.mockResolvedValue(buildNotification({ isRead: true }));

      await service.markRead('user-1', 'notification-1');

      expect(prisma.notification.update).not.toHaveBeenCalled();
    });

    it("throws ForbiddenException when marking someone else's notification", async () => {
      prisma.notification.findUnique.mockResolvedValue(
        buildNotification({ userId: 'someone-else' }),
      );

      await expect(service.markRead('user-1', 'notification-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.notification.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the notification does not exist', async () => {
      prisma.notification.findUnique.mockResolvedValue(null);

      await expect(service.markRead('user-1', 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('markAllRead', () => {
    it('marks every unread notification of the current user as read', async () => {
      await service.markAllRead('user-1');

      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
        data: { isRead: true },
      });
    });
  });

  describe('deleteNotification', () => {
    it('deletes the owned notification', async () => {
      prisma.notification.findUnique.mockResolvedValue(buildNotification());

      await service.deleteNotification('user-1', 'notification-1');

      expect(prisma.notification.delete).toHaveBeenCalledWith({
        where: { id: 'notification-1' },
      });
    });

    it("throws ForbiddenException when deleting someone else's notification", async () => {
      prisma.notification.findUnique.mockResolvedValue(
        buildNotification({ userId: 'someone-else' }),
      );

      await expect(
        service.deleteNotification('user-1', 'notification-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.notification.delete).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the notification does not exist', async () => {
      prisma.notification.findUnique.mockResolvedValue(null);

      await expect(service.deleteNotification('user-1', 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('deleteAll', () => {
    it('deletes every notification belonging to the current user only', async () => {
      await service.deleteAll('user-1');

      expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });
  });
});
