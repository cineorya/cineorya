import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaType, NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationResponse, PaginatedNotifications } from './types';

const NOTIFICATIONS_PAGE_SIZE = 20;

type NotificationWriter =
  | Pick<Prisma.TransactionClient, 'notification'>
  | PrismaService;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  // -----------------------------------------------------------------
  // Creation — called by Friends/Ratings/Watchlist, never by this
  // service's own controller. Each accepts an optional transaction
  // client so the notification can be written atomically together with
  // the business action that caused it, same pattern as ActivityService.
  // -----------------------------------------------------------------

  createFriendRequestNotification(
    recipientId: string,
    actorId: string,
    client: NotificationWriter = this.prisma,
  ) {
    return client.notification.create({
      data: { userId: recipientId, actorId, type: NotificationType.FRIEND_REQUEST },
    });
  }

  createFriendRequestAcceptedNotification(
    recipientId: string,
    actorId: string,
    client: NotificationWriter = this.prisma,
  ) {
    return client.notification.create({
      data: {
        userId: recipientId,
        actorId,
        type: NotificationType.FRIEND_REQUEST_ACCEPTED,
      },
    });
  }

  /** Responding to a friend request (accept OR reject, from any screen —
   * Friends page, profile, notifications list) means the recipient has
   * dealt with it, so its FRIEND_REQUEST notification(s) from that sender
   * are marked read. Without this, answering from the Friends page left
   * the bell badge stuck on a request that no longer needs attention. */
  markFriendRequestNotificationsRead(recipientId: string, actorId: string) {
    return this.prisma.notification.updateMany({
      where: {
        userId: recipientId,
        actorId,
        type: NotificationType.FRIEND_REQUEST,
        isRead: false,
      },
      data: { isRead: true },
    });
  }

  /** Fans out a FRIEND_RATED_TITLE notification to every given friend id.
   * A plain createMany is enough at this scale — no background worker. */
  async notifyFriendsOfRating(
    friendIds: string[],
    actorId: string,
    movieId: string,
    ratingValue: number,
    client: NotificationWriter = this.prisma,
  ): Promise<void> {
    if (friendIds.length === 0) {
      return;
    }
    await client.notification.createMany({
      data: friendIds.map((userId) => ({
        userId,
        actorId,
        movieId,
        ratingValue,
        type: NotificationType.FRIEND_RATED_TITLE,
      })),
    });
  }

  /** Fans out a FRIEND_WATCHED_TITLE notification to every given friend id. */
  async notifyFriendsOfWatched(
    friendIds: string[],
    actorId: string,
    movieId: string,
    client: NotificationWriter = this.prisma,
  ): Promise<void> {
    if (friendIds.length === 0) {
      return;
    }
    await client.notification.createMany({
      data: friendIds.map((userId) => ({
        userId,
        actorId,
        movieId,
        type: NotificationType.FRIEND_WATCHED_TITLE,
      })),
    });
  }

  // -----------------------------------------------------------------
  // Reads & mutations — backing the /notifications endpoints.
  // -----------------------------------------------------------------

  async getNotifications(
    userId: string,
    page: number,
  ): Promise<PaginatedNotifications> {
    const skip = (page - 1) * NOTIFICATIONS_PAGE_SIZE;
    const [notifications, totalResults] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        include: {
          actor: { select: { username: true, avatarUrl: true } },
          movie: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: NOTIFICATIONS_PAGE_SIZE,
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);

    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalResults / NOTIFICATIONS_PAGE_SIZE)),
      totalResults,
      results: notifications.map(toNotificationResponse),
    };
  }

  getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, isRead: false } });
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    const notification = await this.getOwned(notificationId, userId);
    if (notification.isRead) {
      return;
    }
    await this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async deleteNotification(userId: string, notificationId: string): Promise<void> {
    await this.getOwned(notificationId, userId);
    await this.prisma.notification.delete({ where: { id: notificationId } });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.prisma.notification.deleteMany({ where: { userId } });
  }

  private async getOwned(notificationId: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }
    if (notification.userId !== userId) {
      throw new ForbiddenException('You can only manage your own notifications');
    }
    return notification;
  }
}

function toNotificationResponse(notification: {
  id: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: Date;
  ratingValue: number | null;
  actor: { username: string; avatarUrl: string | null } | null;
  movie: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string | null;
  } | null;
}): NotificationResponse {
  return {
    id: notification.id,
    type: notification.type,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
    ratingValue: notification.ratingValue,
    actor: notification.actor
      ? { username: notification.actor.username, avatarUrl: notification.actor.avatarUrl }
      : null,
    title: notification.movie
      ? {
          tmdbId: notification.movie.tmdbId,
          mediaType: notification.movie.mediaType,
          title: notification.movie.title,
          posterPath: notification.movie.posterPath,
        }
      : null,
  };
}
