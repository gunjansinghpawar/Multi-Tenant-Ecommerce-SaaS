"use server";

import { AuthService } from "@commercex/services";
import { createServerSupabaseClient } from "@commercex/auth";
import { cookies } from "next/headers";
import { prisma } from "@commercex/database";

async function getAuthService() {
  const cookieStore = await cookies();
  const client = createServerSupabaseClient(cookieStore);
  return new AuthService(client);
}

export async function getCurrentUserAction() {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    let dbUser = null;
    try {
      dbUser = await prisma.user.findUnique({
        where: { email: user.email },
        include: {
          memberships: {
            include: {
              tenant: true,
              roles: {
                include: {
                  role: true
                }
              }
            }
          },
          platformRoles: {
            include: { role: true }
          }
        }
      });
    } catch (e: any) {
      console.error("Prisma error in getCurrentUserAction:", e);
    }

    if (!dbUser) {
      return {
        success: false,
        error: "User record not found in database. Access denied."
      };
    }

    const isSuperAdmin = dbUser.platformRoles.some((pr: any) => pr.role.scope === 'PLATFORM');
    if (isSuperAdmin) {
      return {
        success: false,
        error: "Super Admins must use the Platform Dashboard."
      };
    }

    if (dbUser.memberships.length === 0) {
      return {
        success: false,
        error: "Access Denied: You do not have any associated stores."
      };
    }

    return {
      success: true,
      data: {
        id: dbUser.id,
        email: dbUser.email,
        emailVerified: dbUser.emailVerified,
        status: dbUser.status,
        createdAt: dbUser.createdAt,
        name: dbUser.name,
        phone: dbUser.phone || "",
        jobTitle: dbUser.jobTitle || "",
        avatarUrl: dbUser.avatarUrl || "",
        initials: dbUser.name.substring(0, 2).toUpperCase(),
        memberships: dbUser.memberships
      }
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to get current user" };
  }
}

export async function updateProfileAction(data: { name: string, phone: string, jobTitle: string }) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const updatedUser = await prisma.user.update({
      where: { email: user.email },
      data: {
        name: data.name,
        phone: data.phone,
        jobTitle: data.jobTitle
      }
    });

    return { success: true, data: updatedUser };
  } catch (error: any) {
    console.error("Failed to update profile:", error);
    return { success: false, error: error.message || "Failed to update profile" };
  }
}


export async function loginAction(data: any) {
  try {
    const authService = await getAuthService();
    const response = await authService.login(data);
    
    // Validate access rules
    const dbUser = await prisma.user.findUnique({
      where: { email: data.email },
      include: {
        memberships: true,
        platformRoles: {
          include: { role: true }
        }
      }
    });

    if (!dbUser) {
      await authService.logout();
      return { error: "Access Denied: Account not found." };
    }

    const isSuperAdmin = dbUser.platformRoles.some((pr: any) => pr.role.scope === 'PLATFORM');
    if (isSuperAdmin) {
      await authService.logout();
      return { error: "Access Denied: Super Admins must use the Platform Dashboard." };
    }

    if (dbUser.memberships.length === 0) {
      await authService.logout();
      return { error: "Access Denied: You do not have any associated stores." };
    }

    return { success: true, user: response.user };
  } catch (error: any) {
    return { error: error.message || "Failed to login" };
  }
}

export async function registerAction(data: any) {
  try {
    const authService = await getAuthService();
    await authService.register(data);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to register" };
  }
}

export async function logoutAction() {
  try {
    const authService = await getAuthService();
    await authService.logout();
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to logout" };
  }
}

export async function forgotPasswordAction(data: any) {
  try {
    const authService = await getAuthService();
    await authService.initiatePasswordReset(data.email);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to initiate reset" };
  }
}

export async function resetPasswordAction(data: any) {
  try {
    const authService = await getAuthService();
    await authService.resetPassword(data.password);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to reset password" };
  }
}

export async function verifyMfaAction(data: any) {
  try {
    const authService = await getAuthService();
    await authService.verifyMFA(data.factorId, data.code);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Invalid code" };
  }
}

export async function verifyEmailAction(data: any) {
  try {
    const authService = await getAuthService();
    await authService.verifyEmail(data.email, data.token);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Invalid token" };
  }
}

export async function changePasswordAction(password: string) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to update password" };
  }
}

export async function getSessionsAction() {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const sessions = await prisma.session.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { device: true }
    });

    const loginAttempts = await prisma.loginAttempt.findMany({
      where: { email: user.email },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    return { success: true, data: { sessions, loginAttempts } };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to get sessions" };
  }
}
