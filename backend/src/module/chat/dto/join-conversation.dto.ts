import { IsUUID } from 'class-validator';

export class JoinConversationDto {
  @IsUUID()
  receiverId: string;
}
