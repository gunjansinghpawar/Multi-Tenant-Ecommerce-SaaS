const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../packages/database/prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

// The following models should KEEP Cascade delete for their children:
// These are tightly coupled owned-entities where soft-deleting the parent means we don't care about the child natively,
// OR they are junction tables.
const keepCascade = [
  'MembershipRole', 'UserPlatformRole', 'RolePermission', 'Session', 'Device', 'MFA', 
  'LoginAttempt', 'OauthAuthorization', 'ProductImage', 'ProductVideo',
  'ProductTranslation', 'CategoryTranslation', 'ProductAttributeValue',
  'ThemeVersion', 'ThemeInstallation', 'BuilderDocument', 'TenantStatusHistory'
];

// First, replace ALL Cascade with Restrict
schema = schema.replace(/onDelete: Cascade/g, 'onDelete: Restrict');

// Now, restore Cascade for the exceptions.
// We do this by searching for models that should cascade.
// Actually, it's easier to find relations TO these models. Wait, if ProductImage belongs to Product, the cascade is ON ProductImage.
for (const model of keepCascade) {
  // Regex to match the model block and replace Restrict with Cascade inside it
  const modelRegex = new RegExp(`(model ${model} \\{[\\s\\S]*?\\})`, 'g');
  schema = schema.replace(modelRegex, (match) => {
    return match.replace(/onDelete: Restrict/g, 'onDelete: Cascade');
  });
}

// Add deleteReason to core models
const coreModels = ['Tenant', 'User', 'Store', 'Customer', 'Product', 'Order', 'Membership'];
for (const model of coreModels) {
  const modelRegex = new RegExp(`(model ${model} \\{[\\s\\S]*?)(isDeleted\\s+Boolean\\s+@default\\(false\\))`, 'g');
  schema = schema.replace(modelRegex, `$1deleteReason String?\n  $2`);
}

// Add composite indexes to some core models
// Example: @@index([tenantId, isDeleted])
const indexModels = ['Customer', 'Order', 'Product', 'Store', 'Category'];
for (const model of indexModels) {
  const modelRegex = new RegExp(`(model ${model} \\{[\\s\\S]*?)(})`, 'g');
  schema = schema.replace(modelRegex, (match, p1, p2) => {
    if (!p1.includes('@@index([tenantId, isDeleted])')) {
      return `${p1}  @@index([tenantId, isDeleted])\n${p2}`;
    }
    return match;
  });
}

fs.writeFileSync(schemaPath, schema, 'utf8');
console.log('Schema updated successfully.');
