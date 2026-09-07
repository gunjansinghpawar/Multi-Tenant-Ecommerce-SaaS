"use server"; // Cache cleared

import { prisma } from '@commercex/database';
import { revalidatePath } from 'next/cache';
import { createServiceRoleClient } from '@commercex/auth';
import { NotificationService } from '@commercex/notifications';

export async function getTenantsAction() {
  try {
    const tenants = await prisma.tenant.findMany({
      where: {
        status: { not: 'DELETED' }
      },
      include: {
        memberships: {
          include: {
            user: true
          }
        },
        settings: true,
        plan: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const formatted = tenants.map(t => {
      // Find the first user as owner or use ownerId if we had a direct relation
      // Since ownerId is just a string, we can try to find the user in memberships
      const ownerMembership = t.memberships.find(m => m.user.id === t.ownerId);
      const ownerEmail = ownerMembership?.user.email || t.memberships[0]?.user.email || "unknown@owner.com";
      
      const planName = t.plan?.name || "No Plan";
      const storageGB = t.plan?.maxStorageGB?.toString() || "0";
      const displayStorage = storageGB === "-1" ? "Unlimited" : `${storageGB} GB`;

      let displayStatus = "Pending";
      if (t.status === "ACTIVE") displayStatus = "Active";
      if (t.status === "SUSPENDED") displayStatus = "Suspended";

      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        owner: ownerEmail,
        plan: planName,
        status: displayStatus,
        created: new Date(t.createdAt).toLocaleDateString(),
        storage: displayStorage
      };
    });

    return { success: true, data: formatted };
  } catch (error: any) {
    console.error("Error fetching tenants:", error);
    return { success: false, error: "Failed to fetch tenants.", data: [] };
  }
}

export async function getAvailablePlansAction() {
  try {
    const plans = await prisma.planTier.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' }
    });
    return { success: true, data: JSON.parse(JSON.stringify(plans)) };
  } catch (error: any) {
    console.error("Error fetching available plans:", error);
    return { success: false, error: "Failed to fetch available plans.", data: [] };
  }
}

export async function createTenantAction(data: { name: string; ownerEmail: string; planId: string }) {
  try {
    const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4);
    
    // 1. Create or get TENANT_ADMIN role
    let role = await prisma.role.findUnique({ where: { name: 'TENANT_ADMIN' } });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: 'TENANT_ADMIN',
          description: 'Store Administrator',
          scope: 'TENANT',
          isSystem: true
        }
      });
    }

    // 2. Generate a temporary password
    const tempPassword = Math.random().toString(36).slice(-8) + 'Tx9!';

    // 3. Create user in Supabase Auth
    const supabaseAdmin = createServiceRoleClient();
    let isNewUser = false;
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.ownerEmail,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { name: data.ownerEmail.split('@')[0] }
    });

    if (authError) {
      const msg = authError.message.toLowerCase();
      if (!msg.includes('already registered') && !msg.includes('already been registered') && !msg.includes('user already exists')) {
        throw new Error(`Auth provisioning failed: ${authError.message}`);
      }
      // If user already exists, we proceed smoothly.
    } else {
      isNewUser = true;
    }

    // 4. Create or get user in Prisma
    let user = await prisma.user.findUnique({ where: { email: data.ownerEmail } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: data.ownerEmail,
          name: data.ownerEmail.split('@')[0],
          // If created in supabase, sync id if needed, but uuid is fine
        }
      });
    }

    // 5. Create Tenant with Membership and Notification Settings
    const tenant = await prisma.tenant.create({
      data: {
        name: data.name,
        slug,
        status: 'ACTIVE',
        ownerId: user.id,
        planId: data.planId,
        settings: {
          create: {
            storeName: data.name,
            supportEmail: data.ownerEmail
          }
        },
        notificationSettings: {
          create: {
            emailEnabled: true,
            smsEnabled: false,
            whatsappEnabled: false
          }
        },
        memberships: {
          create: {
            userId: user.id,
            roles: {
              create: {
                roleId: role.id
              }
            }
          }
        }
      }
    });

    // 6. Send Welcome Email via EventBus/TriggerEvent
    try {
      const notificationSvc = new NotificationService(prisma);
      const adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3002";

      await notificationSvc.triggerEvent({
        tenantId: "PLATFORM", // Super admin template
        eventName: "TENANT_PROVISIONED",
        recipients: { email: data.ownerEmail },
        variables: {
          storeName: data.name,
          loginUrl: adminUrl,
          email: data.ownerEmail,
          tempPassword: isNewUser ? tempPassword : "(Use your existing password)"
        },
        category: "SYSTEM"
      });
    } catch (emailError) {
      console.error("Failed to send welcome email:", emailError);
      // Don't fail the tenant creation if email fails
    }

    revalidatePath("/stores");
    return { success: true, tenant };
  } catch (error: any) {
    console.error("Error creating tenant:", error);
    return { success: false, error: error.message || "Failed to create tenant." };
  }
}

export async function updateTenantStatusAction(id: string, status: "ACTIVE" | "SUSPENDED") {
  try {
    await prisma.tenant.update({
      where: { id },
      data: { status }
    });
    revalidatePath("/stores");
    return { success: true };
  } catch (error: any) {
    console.error("Error updating tenant:", error);
    return { success: false, error: "Failed to update tenant status." };
  }
}

export async function deleteTenantAction(id: string) {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id } });
    if (!tenant) return { success: false, error: "Tenant not found." };

    await prisma.tenant.update({
      where: { id },
      data: { 
        status: 'DELETED',
        isDeleted: true,
        deletedAt: new Date(),
        slug: `${tenant.slug}-deleted-${Date.now()}`,
        ...(tenant.customDomain && { customDomain: `${tenant.customDomain}-deleted-${Date.now()}` })
      }
    });
    revalidatePath("/stores");
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting tenant:", error);
    return { success: false, error: "Failed to delete tenant." };
  }
}
