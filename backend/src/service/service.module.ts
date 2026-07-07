import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppJwtService } from './jwt.service';
import { RedisService } from './redis.service';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [AppJwtService, RedisService],
  exports: [AppJwtService, RedisService],
})
export class ServiceModule {}
