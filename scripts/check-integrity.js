require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkIntegrity() {
  console.log('--- Starting Database Integrity Check ---');
  let issuesFound = 0;

  try {
    // 1. Check for orphaned StorePages
    const orphanedPages = await prisma.storePage.findMany({
      where: {
        store: { isDeleted: true },
        isDeleted: false
      }
    });

    if (orphanedPages.length > 0) {
      console.error(`[WARNING] Found ${orphanedPages.length} active pages belonging to deleted stores.`);
      issuesFound++;
    }

    // 2. Check for orphaned ProductVariants
    const orphanedVariants = await prisma.productVariant.findMany({
      where: {
        product: { isDeleted: true },
        isDeleted: false
      }
    });

    if (orphanedVariants.length > 0) {
      console.error(`[WARNING] Found ${orphanedVariants.length} active variants belonging to deleted products.`);
      issuesFound++;
    }

    // 3. Check for Memberships for deleted Users
    const orphanedMemberships = await prisma.membership.findMany({
      where: {
        user: { isDeleted: true },
        isDeleted: false
      }
    });

    if (orphanedMemberships.length > 0) {
      console.error(`[WARNING] Found ${orphanedMemberships.length} active memberships for deleted users.`);
      issuesFound++;
    }

    if (issuesFound === 0) {
      console.log('✅ No integrity issues found. The database is clean.');
    } else {
      console.log(`❌ Found ${issuesFound} categories of integrity issues.`);
    }

  } catch (error) {
    console.error('Failed to run integrity check:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkIntegrity();
