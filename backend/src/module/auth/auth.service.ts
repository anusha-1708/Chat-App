import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AppJwtService, RefreshTokenPayload } from '../../service/jwt.service';
import { RedisService } from '../../service/redis.service';
import { redisKeys, TTL } from '../../common/constants/redis.const';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

interface RedisSessionValue {
  tokenHash: string;
  createdAt: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: AppJwtService,
    private readonly redis: RedisService,
  ) {}

  // ── Private helpers ──────────────────────────────────────────────────────

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private sessionKey(userId: string, sessionId: string): string {
    return redisKeys.refreshSession(userId, sessionId);
  }

  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  private async verifyPassword(
    plain: string,
    hashed: string,
  ): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  }

  private generateSessionTokens(
    user: { id: string; username: string; email: string },
    sessionId: string,
  ) {
    const accessToken = this.jwtService.signAccessToken({
      sub: user.id,
      username: user.username,
      email: user.email,
      sessionId,
    });

    const refreshToken = this.jwtService.signRefreshToken({
      sub: user.id,
      sessionId,
    });

    return { accessToken, refreshToken };
  }

  private async storeRefreshSession(
    userId: string,
    sessionId: string,
    refreshToken: string,
  ): Promise<void> {
    const value: RedisSessionValue = {
      tokenHash: this.hashToken(refreshToken),
      createdAt: new Date().toISOString(),
    };

    await this.redis.set(
      this.sessionKey(userId, sessionId),
      JSON.stringify(value),
      TTL.REFRESH_SESSION,
    );
  }

  // ── Public methods ───────────────────────────────────────────────────────

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });

    if (existing) {
      throw new ConflictException(
        existing.email === dto.email
          ? 'Email already in use'
          : 'Username already taken',
      );
    }

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        password: await this.hashPassword(dto.password),
      },
      select: { id: true, username: true, email: true },
    });

    const sessionId = randomUUID();
    const { accessToken, refreshToken } = this.generateSessionTokens(
      user,
      sessionId,
    );
    await this.storeRefreshSession(user.id, sessionId, refreshToken);

    return { accessToken, refreshToken, user };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !(await this.verifyPassword(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const sessionId = randomUUID();
    const { accessToken, refreshToken } = this.generateSessionTokens(
      { id: user.id, username: user.username, email: user.email },
      sessionId,
    );
    await this.storeRefreshSession(user.id, sessionId, refreshToken);

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, username: user.username, email: user.email },
    };
  }

  async refresh(refreshToken: string) {
    let payload: RefreshTokenPayload;

    try {
      payload = this.jwtService.verifyRefreshToken(refreshToken);
    } catch (err) {
      const isExpired =
        err instanceof Error && err.name === 'TokenExpiredError';
      throw new UnauthorizedException(
        isExpired
          ? 'Refresh token has expired. Please log in again.'
          : 'Invalid refresh token.',
      );
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    const { sub: userId, sessionId } = payload;

    const stored = await this.redis.get(this.sessionKey(userId, sessionId));
    if (!stored) {
      throw new UnauthorizedException('Session expired. Please log in again.');
    }

    const session = JSON.parse(stored) as RedisSessionValue;

    if (this.hashToken(refreshToken) !== session.tokenHash) {
      // token reuse detected — delete session to protect the user
      await this.redis.del(this.sessionKey(userId, sessionId));
      throw new UnauthorizedException(
        'Refresh token reuse detected. Session revoked.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, email: true },
    });

    if (!user) throw new UnauthorizedException('User not found');

    // rotate: delete old session, create new one
    await this.redis.del(this.sessionKey(userId, sessionId));

    const newSessionId = randomUUID();
    const { accessToken: newAccessToken, refreshToken: newRefreshToken } =
      this.generateSessionTokens(user, newSessionId);

    await this.storeRefreshSession(user.id, newSessionId, newRefreshToken);

    return { accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string): Promise<{ message: string }> {
    const payload = this.jwtService.decode<{
      sub: string;
      sessionId: string;
    } | null>(refreshToken);

    if (payload?.sub && payload?.sessionId) {
      await this.redis.del(this.sessionKey(payload.sub, payload.sessionId));
    }

    return { message: 'Logged out successfully' };
  }
}
