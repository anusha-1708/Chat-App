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
import { Logger } from '@nestjs/common';
import { UsePipes, ValidationPipe } from '@nestjs/common';
import { DefaultEventsMap, Server, Socket } from 'socket.io';
import { AppJwtService } from '../../service/jwt.service';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { MarkReadDto } from './dto/mark-read.dto';
import { JoinConversationDto } from './dto/join-conversation.dto';

interface SocketData {
  userId?: string;
  username?: string;
  refreshTimer?: NodeJS.Timeout;
}

type AuthenticatedSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>;
@WebSocketGateway({
  cors: { origin: '*', credentials: true },
  namespace: '/chat',
})
@UsePipes(new ValidationPipe({ whitelist: true }))
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: AppJwtService,
  ) {}

  private readonly logger = new Logger(ChatGateway.name);

  private static readonly MAX_SESSION_MS = 30 * 60 * 1000; // 30 minutes

  private getTokenFromHandshake(
    client: AuthenticatedSocket,
  ): string | undefined {
    const token = client.handshake.auth?.token as string | undefined;
    if (typeof token === 'string' && token.trim()) return token;
    return undefined;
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

  private getUserId(client: AuthenticatedSocket): string {
    const userId = client.data.userId;
    if (!userId) {
      throw new WsException('Unauthorized socket access');
    }
    return userId;
  }

  async handleConnection(client: AuthenticatedSocket) {
    const token = this.getTokenFromHandshake(client);

    if (!token) {
      this.logger.warn(
        `Client ${client.id} connection rejected: missing token.`,
      );
      client.disconnect(true);
      return;
    }

    try {
      const payload = this.jwtService.verifyAccessToken(token);

      if (payload.type !== 'access') {
        throw new Error('Invalid token type');
      }

      client.data.userId = payload.sub;

      await client.join(this.chatService.personalRoom(payload.sub));

      const decoded = this.jwtService.decode<{ exp: number }>(token);
      this.scheduleDisconnect(client, decoded.exp);

      client.emit('socket_authenticated', { userId: payload.sub });
      console.log(`Socket connected: ${client.id} | user: ${payload.username}`);
    } catch {
      client.emit('auth_error', { message: 'Invalid or expired access token' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    clearTimeout(client.data?.refreshTimer);
    console.log(
      `Socket disconnected: ${client.id} | user: ${client.data?.username}`,
    );
  }

  // ── join_conversation ────────────────────────────────────────────────────
  // Client calls this when opening a chat window with another user.
  // Both users join the same deterministic DM room.
  @SubscribeMessage('join_conversation')
  async handleJoinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: JoinConversationDto,
  ) {
    const userId = this.getUserId(client);

    if (userId === dto.receiverId) {
      throw new WsException('Cannot start a conversation with yourself');
    }

    await this.chatService.ensureUserExists(dto.receiverId);

    const room = this.chatService.conversationRoom(userId, dto.receiverId);
    await client.join(room);

    const history = await this.chatService.getConversation(
      userId,
      dto.receiverId,
    );
    client.emit('conversation_joined', { room, receiverId: dto.receiverId });
    client.emit('conversation_history', history);
  }

  // ── send_message ─────────────────────────────────────────────────────────
  // Persists message to DB and emits once to both users' personal rooms.
  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: SendMessageDto,
  ) {
    const senderId = this.getUserId(client);

    if (senderId === dto.receiverId) {
      throw new WsException('Cannot send message to yourself');
    }

    const message = await this.chatService.sendMessage(senderId, dto);

    const senderRoom = this.chatService.personalRoom(senderId);
    const receiverRoom = this.chatService.personalRoom(dto.receiverId);

    // Personal rooms give reliable per-user delivery across many active DMs.
    this.server.to(senderRoom).to(receiverRoom).emit('new_message', message);
  }

  // ── mark_read ────────────────────────────────────────────────────────────
  // Receiver marks all messages from a sender as read.
  // Notifies the sender via their personal room.
  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: MarkReadDto,
  ) {
    const receiverId = this.getUserId(client);

    await this.chatService.markMessagesRead(receiverId, dto.senderId);

    const room = this.chatService.conversationRoom(receiverId, dto.senderId);

    this.server
      .to(this.chatService.personalRoom(dto.senderId))
      .to(room)
      .emit('messages_read', { readerId: receiverId, senderId: dto.senderId });
  }
}
