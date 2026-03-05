import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create test user
  const user = await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {},
    create: {
      email: 'user@example.com',
      passwordHash: await bcrypt.hash('password123', 10),
    },
  });
  console.log('✅ Created user:', user.email);

  // Create branches
  const branch1 = await prisma.branch.upsert({
    where: { id: 'branch-1' },
    update: {},
    create: {
      id: 'branch-1',
      name: 'Jakarta Central',
      latitude: -6.2088,
      longitude: 106.8456,
      serviceRadiusKm: 25,
      isActive: true,
    },
  });

  const branch2 = await prisma.branch.upsert({
    where: { id: 'branch-2' },
    update: {},
    create: {
      id: 'branch-2',
      name: 'Bandung Branch',
      latitude: -6.9175,
      longitude: 107.6123,
      serviceRadiusKm: 20,
      isActive: true,
    },
  });
  console.log('✅ Created branches:', branch1.name, branch2.name);

  // Create pricing tiers (Global pricing - no branch_id)
  const pricingTier1 = await prisma.pricingTier.upsert({
    where: { id: 'global-tier-1' },
    update: {},
    create: {
      id: 'global-tier-1',
      minDistanceKm: 0,
      maxDistanceKm: 5,
      baseFee: 10000, // 100k IDR
      perKmFee: 0,
      isProgressive: false,
    },
  });

  const pricingTier2 = await prisma.pricingTier.upsert({
    where: { id: 'global-tier-2' },
    update: {},
    create: {
      id: 'global-tier-2',
      minDistanceKm: 5,
      maxDistanceKm: 15,
      baseFee: 10000,
      perKmFee: 2000, // 2k per km
      isProgressive: true,
    },
  });

  const pricingTier3 = await prisma.pricingTier.upsert({
    where: { id: 'global-tier-3' },
    update: {},
    create: {
      id: 'global-tier-3',
      minDistanceKm: 15,
      maxDistanceKm: 50,
      baseFee: 25000,
      perKmFee: 3000,
      isProgressive: true,
    },
  });
  console.log('✅ Created pricing tiers');

  console.log('🎉 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
