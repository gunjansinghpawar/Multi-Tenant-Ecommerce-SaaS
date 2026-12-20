require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const prisma = new PrismaClient();

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const KEY_LENGTH = 32;

function encryptCredentials(text) {
  const keySource = ENCRYPTION_KEY;
  const iv = crypto.randomBytes(IV_LENGTH);
  const salt = crypto.randomBytes(SALT_LENGTH);

  const key = crypto.pbkdf2Sync(keySource, salt, 100000, KEY_LENGTH, 'sha512');
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  
  const authTag = cipher.getAuthTag();

  return `${iv.toString('base64')}:${salt.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
}

const baseEmailHtml = (bodyContent) => `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); }
  .header { background: #18181b; padding: 24px 32px; text-align: center; }
  .header img { height: 32px; }
  .content { padding: 32px; color: #3f3f46; font-size: 16px; line-height: 1.6; }
  .content h1 { color: #18181b; font-size: 24px; font-weight: 600; margin-top: 0; margin-bottom: 24px; }
  .button { display: inline-block; background-color: #3b82f6; color: #ffffff !important; font-weight: 500; text-decoration: none; padding: 12px 24px; border-radius: 6px; margin: 24px 0; }
  .footer { background: #fafafa; padding: 24px 32px; text-align: center; font-size: 14px; color: #71717a; border-top: 1px solid #e4e4e7; }
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="color: white; margin: 0; font-weight: 600;">CommerceX</h2>
    </div>
    <div class="content">
      ${bodyContent}
    </div>
    <div class="footer">
      <p>&copy; {{currentYear}} CommerceX. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;

const templates = [
  {
    name: 'EMAIL::TENANT_PROVISIONED',
    subject: 'Welcome to CommerceX - Your Store is Ready!',
    html: baseEmailHtml(`
      <h1>Store Provisioned Successfully</h1>
      <p>Hello,</p>
      <p>Your new store <strong>{{storeName}}</strong> has been successfully provisioned on CommerceX.</p>
      <p>You can access your admin dashboard using the credentials below:</p>
      <div style="background: #f4f4f5; padding: 16px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0;"><strong>Email:</strong> {{email}}</p>
        <p style="margin: 0;"><strong>Temporary Password:</strong> <code>{{tempPassword}}</code></p>
      </div>
      <p>Please log in and change your password immediately.</p>
      <a href="{{loginUrl}}" class="button">Log In to Dashboard</a>
    `)
  },
  {
    name: 'EMAIL::USER_REGISTER',
    subject: 'Welcome to {{storeName}}',
    html: baseEmailHtml(`
      <h1>Welcome, {{name}}!</h1>
      <p>Thank you for registering an account at <strong>{{storeName}}</strong>.</p>
      <p>We're excited to have you on board. Please verify your email address to get started.</p>
      <a href="{{verifyLink}}" class="button">Verify Email</a>
    `)
  },
  {
    name: 'EMAIL::PASSWORD_RESET',
    subject: 'Password Reset Request',
    html: baseEmailHtml(`
      <h1>Reset Your Password</h1>
      <p>Hello {{name}},</p>
      <p>We received a request to reset your password. This link will expire in {{expiryHours}} hours.</p>
      <p>If you didn't make this request, you can safely ignore this email.</p>
      <a href="{{resetLink}}" class="button">Reset Password</a>
    `)
  }
];

async function seedNotifications() {
  console.log('--- Seeding Notification Platform Defaults ---');

  try {
    // Ensure PLATFORM tenant exists
    const platformTenant = await prisma.tenant.findUnique({ where: { id: 'PLATFORM' } });
    if (!platformTenant) {
      console.error('PLATFORM tenant not found. Please run core seeds first.');
      return;
    }

    // 1. Seed NotificationSettings for PLATFORM
    console.log('Seeding NotificationSettings...');
    let settings = await prisma.notificationSettings.findUnique({ where: { tenantId: 'PLATFORM' } });
    
    if (!settings) {
      settings = await prisma.notificationSettings.create({
        data: {
          tenantId: 'PLATFORM',
          emailEnabled: true,
          smsEnabled: false,
          whatsappEnabled: false,
          defaultFromEmail: 'noreply@commercex.com',
          defaultFromName: 'CommerceX Platform'
        }
      });
    }

    // 2. Seed SMTP Fallback Provider
    console.log('Seeding Fallback SMTP Provider...');
    
    const smtpCreds = encryptCredentials(JSON.stringify({
      host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
      port: parseInt(process.env.SMTP_PORT || '2525'),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || 'test_user',
      pass: process.env.SMTP_PASS || 'test_pass'
    }));

    let provider = await prisma.notificationProvider.findFirst({
      where: { tenantId: 'PLATFORM', channel: 'EMAIL', code: 'SMTP' }
    });

    if (!provider) {
      provider = await prisma.notificationProvider.create({
        data: {
          tenantId: 'PLATFORM',
          channel: 'EMAIL',
          code: 'SMTP',
          name: 'Platform Fallback SMTP',
          status: 'ACTIVE',
          credentials: smtpCreds
        }
      });
    } else {
      provider = await prisma.notificationProvider.update({
        where: { id: provider.id },
        data: { credentials: smtpCreds }
      });
    }

    // Update settings to use this provider
    await prisma.notificationSettings.update({
      where: { id: settings.id },
      data: {
        primaryEmailProviderId: provider.id,
        fallbackEmailProviderId: provider.id
      }
    });

    // 3. Seed Templates
    console.log('Seeding Templates...');
    for (const tpl of templates) {
      const existing = await prisma.notificationTemplate.findFirst({
        where: { tenantId: 'PLATFORM', name: tpl.name }
      });

      const content = JSON.stringify({
        subject: tpl.subject,
        html: tpl.html
      });

      if (existing) {
        await prisma.notificationTemplate.update({
          where: { id: existing.id },
          data: { content }
        });
      } else {
        await prisma.notificationTemplate.create({
          data: {
            tenantId: 'PLATFORM',
            channel: 'EMAIL',
            name: tpl.name,
            content
          }
        });
      }
    }

    console.log('✅ Notification platform defaults seeded successfully.');
  } catch (err) {
    console.error('Failed to seed notifications:', err);
  } finally {
    await prisma.$disconnect();
  }
}

seedNotifications();
