import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  personalRoom(userId: string): string {
    return `user:${userId}`;
  }

  conversationRoom(userAId: string, userBId: string): string {
    return `dm:${this.getRoomKey(userAId, userBId)}`;
  }

  async ensureUserExists(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }
  }

  async sendMessage(senderId: string, dto: SendMessageDto) {
    await this.ensureUserExists(dto.receiverId);

    const message = await this.prisma.message.create({
      data: {
        content: dto.content,
        senderId,
        receiverId: dto.receiverId,
      },
      select: {
        id: true,
        content: true,
        status: true,
        createdAt: true,
        senderId: true,
        receiverId: true,
        sender: { select: { id: true, username: true } },
        receiver: { select: { id: true, username: true } },
      },
    });

    return message;
  }

  async getConversation(
    userAId: string,
    userBId: string,
    limit = 50,
    cursor?: string,
  ) {
    const messages = await this.prisma.message.findMany({
      where: {
        OR: [
          { senderId: userAId, receiverId: userBId },
          { senderId: userBId, receiverId: userAId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      select: {
        id: true,
        content: true,
        status: true,
        createdAt: true,
        senderId: true,
        receiverId: true,
      },
    });

    return messages.reverse();
  }

  async markMessagesRead(receiverId: string, senderId: string) {
    await this.ensureUserExists(senderId);

    await this.prisma.message.updateMany({
      where: { senderId, receiverId, status: { not: 'READ' } },
      data: { status: 'READ' },
    });
  }

  // Deterministic room key — always same regardless of who initiates
  getRoomKey(userAId: string, userBId: string): string {
    return [userAId, userBId].sort().join(':');
  }
}
