import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';
import { CreateGroupDto } from './dto/group.dto';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Room helpers ────────────────────────────────────────────────────────────

  personalRoom(userId: string): string {
    return `user:${userId}`;
  }

  conversationRoom(conversationId: string): string {
    return `conversation:${conversationId}`;
  }

  directConversationKey(userAId: string, userBId: string): string {
    return [userAId, userBId].sort().join(':');
  }

  // ── Serializers ─────────────────────────────────────────────────────────────

  private participantSelect() {
    return {
      select: {
        userId: true,
        role: true,
        lastReadMessageId: true,
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            profileImage: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' as const },
    };
  }

  private messageSelect() {
    return {
      id: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      conversationId: true,
      senderId: true,
      sender: { select: { id: true, username: true } },
    };
  }

  // ── Guards ──────────────────────────────────────────────────────────────────

  async ensureUserExists(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');
  }

  async assertMember(conversationId: string, userId: string) {
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { id: true, lastReadMessageId: true },
    });
    if (!participant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }
    return participant;
  }

  async assertAdmin(conversationId: string, userId: string) {
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { id: true, role: true },
    });
    if (!participant || participant.role !== 'ADMIN') {
      throw new ForbiddenException('Only admins can perform this action');
    }
    return participant;
  }

  // ── Conversations ────────────────────────────────────────────────────────────

  async getOrCreateDirectConversation(userAId: string, userBId: string) {
    await this.ensureUserExists(userBId);
    const directKey = this.directConversationKey(userAId, userBId);

    const existing = await this.prisma.conversation.findUnique({
      where: { directKey },
      include: { participants: this.participantSelect() },
    });

    if (existing?.participants.length === 2) return existing;

    try {
      return await this.prisma.conversation.create({
        data: {
          type: 'DIRECT',
          directKey,
          participants: {
            create: [{ userId: userAId }, { userId: userBId }],
          },
        },
        include: { participants: this.participantSelect() },
      });
    } catch {
      const conversation = await this.prisma.conversation.findUnique({
        where: { directKey },
        include: { participants: this.participantSelect() },
      });
      if (conversation) return conversation;
      throw new BadRequestException('Failed to create direct conversation');
    }
  }

  async createGroupConversation(creatorId: string, dto: CreateGroupDto) {
    const allParticipantIds = Array.from(new Set([creatorId, ...dto.userIds]));
    return this.prisma.conversation.create({
      data: {
        type: 'GROUP',
        name: dto.name,
        avatar: dto.avatar,
        directKey: null,
        createdByUserId: creatorId,
        participants: {
          create: allParticipantIds.map((userId) => ({
            userId,
            role: userId === creatorId ? 'ADMIN' : 'MEMBER',
          })),
        },
      },
      include: { participants: this.participantSelect() },
    });
  }

  async listConversations(userId: string) {
    const participations = await this.prisma.conversationParticipant.findMany({
      where: { userId },
      include: {
        conversation: {
          include: {
            participants: this.participantSelect(),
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
        },
      },
      orderBy: { conversation: { updatedAt: 'desc' } },
    });

    return Promise.all(
      participations.map(async (p) => {
        const { conversation } = p;
        const lastReadMessage = p.lastReadMessageId
          ? await this.prisma.message.findUnique({
              where: { id: p.lastReadMessageId },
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

        const lastMessage = conversation.messages[0] ?? null;
        return {
          id: conversation.id,
          type: conversation.type,
          name: conversation.name,
          avatar: conversation.avatar,
          participants: conversation.participants,
          lastMessage: lastMessage?.content ?? null,
          lastMessageAt: lastMessage?.createdAt ?? null,
          unreadCount,
        };
      }),
    );
  }

  async joinConversation(userId: string, conversationId: string) {
    await this.assertMember(conversationId, userId);

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: this.participantSelect() },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');

    const messages = await this.getConversationMessages(conversationId, userId);
    return { conversation, messages };
  }

  async addMembers(
    conversationId: string,
    currentUserId: string,
    userIds: string[],
  ) {
    await this.assertAdmin(conversationId, currentUserId);

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.type !== 'GROUP') {
      throw new BadRequestException(
        'Members can only be added to group conversations',
      );
    }

    const existing = await this.prisma.conversationParticipant.findMany({
      where: { conversationId },
      select: { userId: true },
    });

    const existingIds = new Set(existing.map((p) => p.userId));
    const newUserIds = userIds.filter((id) => !existingIds.has(id));

    if (newUserIds.length === 0) {
      return { added: [], message: 'All users are already members' };
    }

    const users = await this.prisma.user.findMany({
      where: { id: { in: newUserIds } },
      select: { id: true },
    });

    if (users.length !== newUserIds.length) {
      throw new NotFoundException('One or more users do not exist');
    }

    await this.prisma.conversationParticipant.createMany({
      data: newUserIds.map((userId) => ({
        conversationId,
        userId,
        role: 'MEMBER',
      })),
    });

    return { added: newUserIds };
  }

  async removeMember(
    conversationId: string,
    currentUserId: string,
    targetUserId: string,
  ) {
    await this.assertAdmin(conversationId, currentUserId);
    if (targetUserId === currentUserId) {
      throw new BadRequestException('Admin cannot remove themselves');
    }
    await this.prisma.conversationParticipant.delete({
      where: {
        conversationId_userId: { conversationId, userId: targetUserId },
      },
    });
    return { removed: targetUserId };
  }

  async renameGroup(
    conversationId: string,
    currentUserId: string,
    name: string,
  ) {
    await this.assertAdmin(conversationId, currentUserId);
    return this.prisma.conversation.update({
      where: { id: conversationId },
      data: { name },
      select: { id: true, name: true },
    });
  }

  async deleteConversation(conversationId: string, currentUserId: string) {
    await this.assertAdmin(conversationId, currentUserId);
    await this.prisma.conversation.delete({ where: { id: conversationId } });
    return { deleted: conversationId };
  }

  // ── Messages ────────────────────────────────────────────────────────────────

  async sendMessage(senderId: string, dto: SendMessageDto) {
    await this.assertMember(dto.conversationId, senderId);

    return this.prisma.message.create({
      data: {
        content: dto.content,
        senderId,
        conversationId: dto.conversationId,
      },
      select: this.messageSelect(),
    });
  }

  async getConversationMessages(
    conversationId: string,
    requesterId: string,
    limit = 50,
    cursor?: string,
  ) {
    await this.assertMember(conversationId, requesterId);
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      select: this.messageSelect(),
    });
    return messages.reverse();
  }

  // ── Read receipts ───────────────────────────────────────────────────────────

  async markConversationRead(userId: string, conversationId: string) {
    await this.assertMember(conversationId, userId);

    const latestMessage = await this.prisma.message.findFirst({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    if (!latestMessage) {
      return { conversationId, readerId: userId, lastReadMessageId: null };
    }

    await this.prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadMessageId: latestMessage.id },
    });

    return {
      conversationId,
      readerId: userId,
      lastReadMessageId: latestMessage.id,
    };
  }
}
