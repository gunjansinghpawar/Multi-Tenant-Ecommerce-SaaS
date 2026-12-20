import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
p.notificationSettings.update({ where: { tenantId: 'PLATFORM' }, data: { emailEnabled: true, smsEnabled: true, whatsappEnabled: true } }).then(console.log).catch(console.error).finally(() => p.$disconnect());
