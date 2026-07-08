import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService as NestJwtService, type JwtSignOptions } from '@nestjs/jwt';

export interface AccessTokenPayload {
  sub: string;
  username: string;
  email: string;
  sessionId: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  sessionId: string;
  type: 'refresh';
  iat?: number;
  exp?: number;
}

@Injectable()
export class AppJwtService {
  constructor(
    private readonly jwtService: NestJwtService,
    private readonly config: ConfigService,
  ) {}

  private getJwtExpiry(path: string): JwtSignOptions['expiresIn'] {
    return this.config.getOrThrow<string>(path) as JwtSignOptions['expiresIn'];
  }

  signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
    return this.jwtService.sign(
      { ...payload, type: 'access' },
      {
        secret: this.config.getOrThrow<string>('jwt.accessSecret'),
        expiresIn: this.getJwtExpiry('jwt.accessExpiresIn'),
      },
    );
  }

  signRefreshToken(
    payload: Omit<RefreshTokenPayload, 'type' | 'iat' | 'exp'>,
  ): string {
    return this.jwtService.sign(
      { ...payload, type: 'refresh' },
      {
        secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
        expiresIn: this.getJwtExpiry('jwt.refreshExpiresIn'),
      },
    );
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    return this.jwtService.verify<AccessTokenPayload>(token, {
      secret: this.config.getOrThrow<string>('jwt.accessSecret'),
    });
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    return this.jwtService.verify<RefreshTokenPayload>(token, {
      secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
    });
  }

  decode<T>(token: string): T {
    return this.jwtService.decode<T>(token);
  }
}
