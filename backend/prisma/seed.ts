import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const USERS = [
  { username: 'alice', email: 'alice@chatify.dev' },
  { username: 'bob', email: 'bob@chatify.dev' },
  { username: 'charlie', email: 'charlie@chatify.dev' },
  { username: 'diana', email: 'diana@chatify.dev' },
  { username: 'evan', email: 'evan@chatify.dev' },
  { username: 'fiona', email: 'fiona@chatify.dev' },
  { username: 'george', email: 'george@chatify.dev' },
  { username: 'hannah', email: 'hannah@chatify.dev' },
];
const PASSWORD = 'Password@123';

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);

  for (const u of USERS) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, password: hash, isVerified: true },
    });
  }

  console.log(`✅ Seeded ${USERS.length} users — password: ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
