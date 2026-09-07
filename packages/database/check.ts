import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();

async function main() {
  const s = await p.notificationSettings.findUnique({where: {tenantId: 'PLATFORM'}});
  console.log('Settings:', s);
  
  const t = await p.notificationTemplate.findMany({where: {tenantId: 'PLATFORM', name: 'EMAIL::TENANT_PROVISIONED'}});
  console.log('Templates:', t);
  
  const l = await p.notificationLog.findMany({orderBy: {createdAt: 'desc'}, take: 5});
  console.log('Logs:', l);
}

main().finally(() => p.$disconnect());
