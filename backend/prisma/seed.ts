import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, ConversationType } from '../generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const password = 'Password@123';

const users = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    username: 'ava',
    email: 'ava@chatify.dev',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    username: 'ben',
    email: 'ben@chatify.dev',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    username: 'chloe',
    email: 'chloe@chatify.dev',
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    username: 'dev',
    email: 'dev@chatify.dev',
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    username: 'elena',
    email: 'elena@chatify.dev',
  },
  {
    id: '66666666-6666-4666-8666-666666666666',
    username: 'farhan',
    email: 'farhan@chatify.dev',
  },
  {
    id: '77777777-7777-4777-8777-777777777777',
    username: 'gia',
    email: 'gia@chatify.dev',
  },
  {
    id: '88888888-8888-4888-8888-888888888888',
    username: 'hari',
    email: 'hari@chatify.dev',
  },
];

const conversations: Array<{
  id: string;
  type: ConversationType;
  name?: string;
  participantIds: string[];
  messages: Array<{
    id: string;
    senderId: string;
    content: string;
    createdAt: Date;
  }>;
  reads: Array<{ userId: string; lastReadMessageId: string | null }>;
}> = [
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    type: ConversationType.DIRECT,
    participantIds: [users[0].id, users[1].id],
    messages: [
      {
        id: '10000000-0000-4000-8000-000000000001',
        senderId: users[0].id,
        content: 'Hey Ben, can you test the new chat flow?',
        createdAt: new Date('2026-07-09T08:00:00.000Z'),
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        senderId: users[1].id,
        content: 'Yes, logging in now. The conversation list looks good.',
        createdAt: new Date('2026-07-09T08:01:00.000Z'),
      },
      {
        id: '10000000-0000-4000-8000-000000000003',
        senderId: users[0].id,
        content: 'Nice. Send me a message when you see this.',
        createdAt: new Date('2026-07-09T08:02:00.000Z'),
      },
    ],
    reads: [
      {
        userId: users[0].id,
        lastReadMessageId: '10000000-0000-4000-8000-000000000002',
      },
      {
        userId: users[1].id,
        lastReadMessageId: '10000000-0000-4000-8000-000000000003',
      },
    ],
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    type: ConversationType.DIRECT,
    participantIds: [users[0].id, users[2].id],
    messages: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        senderId: users[2].id,
        content: 'Ava, did the read receipts update for you?',
        createdAt: new Date('2026-07-09T08:05:00.000Z'),
      },
      {
        id: '20000000-0000-4000-8000-000000000002',
        senderId: users[0].id,
        content: 'They should now be based on lastReadMessageId.',
        createdAt: new Date('2026-07-09T08:06:00.000Z'),
      },
    ],
    reads: [
      {
        userId: users[0].id,
        lastReadMessageId: '20000000-0000-4000-8000-000000000002',
      },
      {
        userId: users[2].id,
        lastReadMessageId: '20000000-0000-4000-8000-000000000001',
      },
    ],
  },
  {
    id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    type: ConversationType.GROUP,
    name: 'Testing Group',
    participantIds: [users[3].id, users[4].id, users[5].id],
    messages: [
      {
        id: '30000000-0000-4000-8000-000000000001',
        senderId: users[3].id,
        content: 'Elena, this is a seeded conversation for login testing.',
        createdAt: new Date('2026-07-09T08:10:00.000Z'),
      },
      {
        id: '30000000-0000-4000-8000-000000000002',
        senderId: users[4].id,
        content: 'Great, I can reply from another browser session.',
        createdAt: new Date('2026-07-09T08:11:00.000Z'),
      },
      {
        id: '30000000-0000-4000-8000-000000000003',
        senderId: users[5].id,
        content: 'I joined the group and I can see the previous messages.',
        createdAt: new Date('2026-07-09T08:12:00.000Z'),
      },
    ],
    reads: [
      {
        userId: users[3].id,
        lastReadMessageId: '30000000-0000-4000-8000-000000000002',
      },
      {
        userId: users[4].id,
        lastReadMessageId: '30000000-0000-4000-8000-000000000001',
      },
      {
        userId: users[5].id,
        lastReadMessageId: null,
      },
    ],
  },
  {
    id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    type: ConversationType.DIRECT,
    participantIds: [users[5].id, users[6].id],
    messages: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        senderId: users[5].id,
        content: 'Gia, want to check unread counts?',
        createdAt: new Date('2026-07-09T08:15:00.000Z'),
      },
      {
        id: '40000000-0000-4000-8000-000000000002',
        senderId: users[5].id,
        content: 'There should be two unread messages if you log in as Gia.',
        createdAt: new Date('2026-07-09T08:16:00.000Z'),
      },
    ],
    reads: [
      {
        userId: users[5].id,
        lastReadMessageId: '40000000-0000-4000-8000-000000000002',
      },
      { userId: users[6].id, lastReadMessageId: null },
    ],
  },
];

async function main() {
  const hashedPassword = await bcrypt.hash(password, 10);

  for (const user of users) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        username: user.username,
        email: user.email,
        password: hashedPassword,
        isActive: true,
        isVerified: true,
        deletedAt: null,
      },
      create: {
        ...user,
        password: hashedPassword,
        isActive: true,
        isVerified: true,
      },
    });
  }

  for (const conversation of conversations) {
    const isDirectConversation = conversation.participantIds.length === 2;

    await prisma.conversation.upsert({
      where: { id: conversation.id },
      update: {
        directKey: isDirectConversation
          ? directConversationKey(conversation.participantIds)
          : undefined,
        name: conversation.type === 'GROUP' ? conversation.name : undefined,
      },
      create: {
        id: conversation.id,
        type: conversation.type,
        directKey: isDirectConversation
          ? directConversationKey(conversation.participantIds)
          : undefined,
        name: conversation.type === 'GROUP' ? conversation.name : undefined,
        participants: {
          create: conversation.participantIds.map((userId) => ({ userId })),
        },
      },
    });

    for (const message of conversation.messages) {
      await prisma.message.upsert({
        where: { id: message.id },
        update: {
          content: message.content,
          senderId: message.senderId,
          createdAt: message.createdAt,
        },
        create: {
          ...message,
          conversationId: conversation.id,
        },
      });
    }

    for (const read of conversation.reads) {
      await prisma.conversationParticipant.update({
        where: {
          conversationId_userId: {
            conversationId: conversation.id,
            userId: read.userId,
          },
        },
        data: { lastReadMessageId: read.lastReadMessageId },
      });
    }
  }

  console.log(`Seeded ${users.length} users with password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

function directConversationKey(participantIds: string[]): string {
  return [...participantIds].sort().join(':');
}
