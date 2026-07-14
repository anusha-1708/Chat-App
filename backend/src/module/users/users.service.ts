import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from 'src/service/redis.service';
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}
  // Own userId is passed to the function to exclude the current user from the list of users returned.
  //  The function retrieves all users from the database except for the one with the provided userId,
  //  and also includes information about any direct conversations between the current user and each of the other users,
  //  including the last message and unread message count.
  async findAllExcept(userId: string) {
    const users = await this.prisma.user.findMany({
      where: { id: { not: userId }, deletedAt: null, isActive: true },
      select: {
        id: true,
        username: true,
        email: true,
        profileImage: true,
        lastSeenAt: true,
      },
      orderBy: { username: 'desc' },
    });

    return Promise.all(
      users.map(async (user) => {
        const redisStatus = await this.redis.get(`user:status:${user.id}`);
        const isOnline = redisStatus === 'online';
        const conversation = await this.prisma.conversation.findFirst({
          where: { directKey: this.directConversationKey(userId, user.id) },
          include: {
            participants: {
              select: {
                userId: true,
                lastReadMessageId: true,
              },
            },
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                content: true,
                createdAt: true,
                senderId: true,
              },
            },
          },
          orderBy: { updatedAt: 'desc' },
        });

        if (!conversation || conversation.participants.length !== 2) {
          return {
            ...user,
            conversationId: null,
            lastMessage: null,
            lastMessageAt: null,
            unreadCount: 0,
          };
        }

        const currentParticipant = conversation.participants.find(
          (participant) => participant.userId === userId,
        );
        const lastReadMessageId = currentParticipant?.lastReadMessageId;
        const lastReadMessage = lastReadMessageId
          ? await this.prisma.message.findUnique({
              where: { id: lastReadMessageId },
              select: { createdAt: true },
            })
          : null;

        const unreadCount = await this.prisma.message.count({
          where: {
            conversationId: conversation.id,
            senderId: { not: userId },
            ...(lastReadMessage
              ? { createdAt: { gt: lastReadMessage.createdAt } }
              : {}),
          },
        });

        const latestMessage = conversation.messages[0];

        return {
          ...user,
          isOnline,
          lastSeenAt: user.lastSeenAt,
          conversationId: conversation.id,
          lastMessage: latestMessage?.content ?? null,
          lastMessageAt: latestMessage?.createdAt ?? null,
          unreadCount,
        };
      }),
    );
  }

  private directConversationKey(userAId: string, userBId: string): string {
    return [userAId, userBId].sort().join(':');
  }
}
