import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { DefaultEventsMap, Server, Socket } from 'socket.io';
import { AppJwtService } from '../../service/jwt.service';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { MarkReadDto } from './dto/mark-read.dto';
import { JoinConversationDto } from './dto/join-conversation.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { RedisService } from 'src/service/redis.service';
interface SocketData {
  userId?: string;
  username?: string;
  refreshTimer?: NodeJS.Timeout;
}

type AuthenticatedSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

@WebSocketGateway({
  cors: { origin: process.env.FRONTEND_URL, credentials: true },
  namespace: '/chat',
})
@UsePipes(new ValidationPipe({ whitelist: true }))
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  private static readonly MAX_SESSION_MS = 30 * 60 * 1000;

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: AppJwtService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private getToken(client: AuthenticatedSocket): string | undefined {
    const token = client.handshake.auth?.token as string | undefined;
    return typeof token === 'string' && token.trim() ? token : undefined;
  }

  private getUserId(client: AuthenticatedSocket): string {
    const userId = client.data.userId;
    if (!userId) throw new WsException('Unauthorized');
    return userId;
  }

  private scheduleDisconnect(
    client: AuthenticatedSocket,
    tokenExp: number,
  ): void {
    const delay = Math.min(
      tokenExp * 1000 - Date.now(),
      ChatGateway.MAX_SESSION_MS,
    );

    client.data.refreshTimer = setTimeout(() => {
      client.emit('token_refresh_required', {
        message: 'Session expiring. Refresh your token and reconnect.',
      });
      client.disconnect(true);
    }, delay);
  }

  async handleConnection(client: AuthenticatedSocket) {
    const token = this.getToken(client);

    if (!token) {
      this.logger.warn(
        `Client ${client.id} connection rejected: missing token.`,
      );
      client.disconnect(true);
      return;
    }

    try {
      const payload = this.jwtService.verifyAccessToken(token);

      if (payload.type !== 'access') throw new Error('Invalid token type');

      client.data.userId = payload.sub;
      client.data.username = payload.username;

      await client.join(this.chatService.personalRoom(payload.sub));

      await this.redis.set(
        `user:status:${payload.sub}`,
        'online',
        1 * 24 * 60 * 60,
      );

      this.server.emit('user_status_changed', {
        userId: payload.sub,
        isOnline: true,
        lastSeenAt: null,
      });
      const decoded = this.jwtService.decode<{ exp: number }>(token);
      this.scheduleDisconnect(client, decoded.exp);

      client.emit('socket_authenticated', { userId: payload.sub });
      this.logger.log(`[${client.id}] connected | user: ${payload.username}`);
    } catch {
      client.emit('auth_error', { message: 'Invalid or expired access token' });
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    clearTimeout(client.data?.refreshTimer);
    const userId = client.data?.userId;

    if (userId) {
      const lastSeenAt = new Date();

      await this.redis.del(`user:status:${userId}`);

      await this.prisma.user.update({
        where: { id: userId },
        data: { lastSeenAt },
      });

      this.server.emit('user_status_changed', {
        userId,
        isOnline: false,
        lastSeenAt: lastSeenAt.toISOString(),
      });
    }
    this.logger.log(
      `[${client.id}] disconnected | user: ${client.data?.username}`,
    );
  }

  // ── join_conversation ────────────────────────────────────────────────────────
  // Client sends conversationId (pre-created via HTTP).
  // Server verifies membership, joins the socket to the conversation room,
  // and returns the message history.

  @SubscribeMessage('join_conversation')
  async handleJoinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: JoinConversationDto,
  ) {
    const userId = this.getUserId(client);

    const { conversation, messages } = await this.chatService.joinConversation(
      userId,
      dto.conversationId,
    );

    const room = this.chatService.conversationRoom(dto.conversationId);
    await client.join(room);

    client.emit('conversation_joined', { conversation });
    client.emit('conversation_history', { messages });
  }

  // ── send_message ─────────────────────────────────────────────────────────────
  // Persists the message and broadcasts to the entire conversation room.
  // Works identically for direct and group conversations.

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: SendMessageDto,
  ) {
    const senderId = this.getUserId(client);

    const message = await this.chatService.sendMessage(senderId, dto);

    const room = this.chatService.conversationRoom(dto.conversationId);
    this.server.to(room).emit('new_message', message);
  }

  // ── mark_read ────────────────────────────────────────────────────────────────
  // Updates lastReadMessageId for the user in this conversation.
  // Broadcasts to the conversation room so all participants see the read receipt.

  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: MarkReadDto,
  ) {
    const userId = this.getUserId(client);

    const result = await this.chatService.markConversationRead(
      userId,
      dto.conversationId,
    );

    const room = this.chatService.conversationRoom(dto.conversationId);
    this.server.to(room).emit('messages_read', result);
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: MarkReadDto,
  ) {
    const userId = this.getUserId(client);
    const username = client.data.username;
    const room =  this.chatService.conversationRoom(dto.conversationId);
    client.to(room).emit('user_typing', {
      userId,
      conversationId: dto.conversationId,
      username,
    });
  }

  @SubscribeMessage('stop_typing')
  async handleStopTyping(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: { conversationId: string },
  ) {
    const userId = this.getUserId(client);
    const room = this.chatService.conversationRoom(dto.conversationId);

    client.to(room).emit('user_stop_typing', {
      conversationId: dto.conversationId,
      userId,
    });
  }
}
