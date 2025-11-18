import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Seed AppIdentifier table
  const appIdentifiers = [
    {
      name: 'DY_APP',
      identifier: 'abcxy123',
    },
    {
      name: 'DIGI_LOCKER',
      identifier: 'uytuygxy123',
    },
  ];

  for (const appId of appIdentifiers) {
    await prisma.appIdentifier.upsert({
      where: { name: appId.name },
      update: {},
      create: appId,
    });
    console.log(`Created/Updated AppIdentifier: ${appId.name}`);
  }

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
