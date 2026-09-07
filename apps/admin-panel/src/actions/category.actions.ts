"use server";

import { createServerSupabaseClient } from "@commercex/auth";
import { cookies } from "next/headers";
import { prisma } from "@commercex/database";

// Basic auth check utility
async function getTenantId() {
  const cookieStore = await cookies();
  const client = createServerSupabaseClient(cookieStore);
  const { data: { user } } = await client.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  const dbUser = await prisma.user.findUnique({
    where: { email: user.email },
    include: { memberships: true }
  });

  if (!dbUser || dbUser.memberships.length === 0) {
    throw new Error("Access Denied");
  }

  return { tenantId: dbUser.memberships[0].tenantId, userId: dbUser.id };
}

export async function getCategoriesAction() {
  try {
    const { tenantId } = await getTenantId();

    const categories = await prisma.category.findMany({
      where: { tenantId, isDeleted: false },
      include: {
        seo: true,
        categoryMedias: true,
        _count: {
          select: { products: { where: { isDeleted: false } } }
        }
      }
    });

    // We transform the flat list into a tree
    const categoryMap = new Map();
    categories.forEach(cat => {
      // Find banner and icon from categoryMedias if they exist
      const banner = cat.categoryMedias.find(m => m.type === 'BANNER')?.url;
      const icon = cat.categoryMedias.find(m => m.type === 'ICON')?.url;

      categoryMap.set(cat.id, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description || "",
        parentId: cat.parentId || "root",
        // @ts-ignore - mapping isActive to true since we didn't add it to DB yet or assuming active
        isActive: true, 
        productsCount: cat._count.products,
        metaTitle: cat.seo?.title || "",
        metaDescription: cat.seo?.description || "",
        bannerUrl: banner || "",
        iconUrl: icon || "",
        children: []
      });
    });

    const rootNodes: any[] = [];
    
    categoryMap.forEach(node => {
      if (node.parentId && node.parentId !== "root" && categoryMap.has(node.parentId)) {
        categoryMap.get(node.parentId).children.push(node);
      } else {
        rootNodes.push(node);
      }
    });

    return { success: true, data: rootNodes };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createCategoryAction(data: any) {
  try {
    const { tenantId, userId } = await getTenantId();

    const newCategory = await prisma.category.create({
      data: {
        tenantId,
        name: data.name,
        slug: data.slug,
        description: data.description,
        parentId: data.parentId === "root" ? null : data.parentId,
        createdById: userId,
        updatedById: userId,
        seo: (data.metaTitle || data.metaDescription) ? {
          create: {
            title: data.metaTitle,
            description: data.metaDescription,
            createdById: userId,
            updatedById: userId
          }
        } : undefined
      }
    });

    // Handle media (banner/icon)
    const mediaOps = [];
    if (data.bannerUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: newCategory.id, type: "BANNER", url: data.bannerUrl, createdById: userId, updatedById: userId }
      }));
    }
    if (data.iconUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: newCategory.id, type: "ICON", url: data.iconUrl, createdById: userId, updatedById: userId }
      }));
    }
    if (mediaOps.length > 0) {
      await Promise.all(mediaOps);
    }

    return { success: true, data: newCategory };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateCategoryAction(id: string, data: any) {
  try {
    const { tenantId, userId } = await getTenantId();

    const existing = await prisma.category.findFirst({
      where: { id, tenantId, isDeleted: false }
    });

    if (!existing) return { success: false, error: "Category not found" };

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        parentId: data.parentId === "root" ? null : data.parentId,
        updatedById: userId,
        seo: {
          upsert: {
            create: { title: data.metaTitle, description: data.metaDescription, createdById: userId, updatedById: userId },
            update: { title: data.metaTitle, description: data.metaDescription, updatedById: userId }
          }
        }
      }
    });

    // Update media (simplified: delete old, create new)
    await prisma.categoryMedia.deleteMany({ where: { categoryId: id } });
    const mediaOps = [];
    if (data.bannerUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: id, type: "BANNER", url: data.bannerUrl, createdById: userId, updatedById: userId }
      }));
    }
    if (data.iconUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: id, type: "ICON", url: data.iconUrl, createdById: userId, updatedById: userId }
      }));
    }
    if (mediaOps.length > 0) {
      await Promise.all(mediaOps);
    }

    return { success: true, data: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteCategoryAction(id: string) {
  try {
    const { tenantId, userId } = await getTenantId();

    const existing = await prisma.category.findFirst({
      where: { id, tenantId, isDeleted: false }
    });

    if (!existing) return { success: false, error: "Category not found" };

    // Mark as deleted instead of actual delete
    await prisma.category.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        updatedById: userId
      }
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
