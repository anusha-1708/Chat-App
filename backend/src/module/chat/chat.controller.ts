import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { IsUUID } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AccessTokenPayload } from '../../service/jwt.service';
import { ChatService } from './chat.service';

class DirectConversationDto {
  @IsUUID()
  receiverId: string;
}

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('direct')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get or create a direct conversation' })
  getOrCreateDirect(
    @Req() req: Request & { user: AccessTokenPayload },
    @Body() dto: DirectConversationDto,
  ) {
    return this.chatService.getOrCreateDirectConversation(req.user.sub, dto.receiverId);
  }
}
