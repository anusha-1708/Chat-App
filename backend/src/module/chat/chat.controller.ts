import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  ArrayMinSize,
  ArrayUnique,
} from 'class-validator';
import { Request } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AccessTokenPayload } from '../../service/jwt.service';
import { ChatService } from './chat.service';
import { CreateGroupDto } from './dto/group.dto';

class DirectConversationDto {
  @IsUUID()
  targetUserId: string;
}

class AddMembersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  userIds: string[];
}

class RemoveMemberDto {
  @IsUUID()
  userId: string;
}

class RenameGroupDto {
  @IsString()
  @MaxLength(100)
  name: string;
}

type AuthReq = Request & { user: AccessTokenPayload };

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('direct')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get or create a direct conversation' })
  getOrCreateDirect(@Req() req: AuthReq, @Body() dto: DirectConversationDto) {
    return this.chatService.getOrCreateDirectConversation(
      req.user.sub,
      dto.targetUserId,
    );
  }

  @Post('group')
  @ApiOperation({ summary: 'Create a group conversation' })
  createGroup(@Req() req: AuthReq, @Body() dto: CreateGroupDto) {
    return this.chatService.createGroupConversation(req.user.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all conversations for the current user' })
  listConversations(@Req() req: AuthReq) {
    return this.chatService.listConversations(req.user.sub);
  }

  @Get(':conversationId/messages')
  @ApiOperation({ summary: 'Get paginated messages for a conversation' })
  getMessages(
    @Req() req: AuthReq,
    @Param('conversationId') conversationId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.chatService.getConversationMessages(
      conversationId,
      req.user.sub,
      limit ? parseInt(limit, 10) : 50,
      cursor,
    );
  }

  @Post(':conversationId/members')
  @ApiOperation({ summary: 'Add members to a group (admin only)' })
  addMembers(
    @Req() req: AuthReq,
    @Param('conversationId') conversationId: string,
    @Body() dto: AddMembersDto,
  ) {
    return this.chatService.addMembers(
      conversationId,
      req.user.sub,
      dto.userIds,
    );
  }

  @Delete(':conversationId/members/:userId')
  @ApiOperation({ summary: 'Remove a member from a group (admin only)' })
  removeMember(
    @Req() req: AuthReq,
    @Param('conversationId') conversationId: string,
    @Param() dto: RemoveMemberDto,
  ) {
    return this.chatService.removeMember(
      conversationId,
      req.user.sub,
      dto.userId,
    );
  }

  @Patch(':conversationId/name')
  @ApiOperation({ summary: 'Rename a group (admin only)' })
  renameGroup(
    @Req() req: AuthReq,
    @Param('conversationId') conversationId: string,
    @Body() dto: RenameGroupDto,
  ) {
    return this.chatService.renameGroup(conversationId, req.user.sub, dto.name);
  }

  @Delete(':conversationId')
  @ApiOperation({ summary: 'Delete a group conversation (admin only)' })
  deleteConversation(
    @Req() req: AuthReq,
    @Param('conversationId') conversationId: string,
  ) {
    return this.chatService.deleteConversation(conversationId, req.user.sub);
  }
}
