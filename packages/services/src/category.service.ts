import { BaseService } from './base.service';
import { prisma } from '@commercex/database';

export class CategoryService extends BaseService {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  async getCategoriesAsTree() {
    if (!this.tenantId) throw new Error("Tenant context required");
    
    const categories = await prisma.category.findMany({
      where: { tenantId: this.tenantId, isDeleted: false },
      include: {
        seo: true,
        categoryMedias: true,
        _count: { select: { products: { where: { isDeleted: false } } } }
      }
    });

    const categoryMap = new Map();
    categories.forEach(cat => {
      const banner = cat.categoryMedias.find(m => m.type === 'BANNER')?.url;
      const icon = cat.categoryMedias.find(m => m.type === 'ICON')?.url;

      categoryMap.set(cat.id, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description || "",
        parentId: cat.parentId || "root",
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

    return rootNodes;
  }

  async createCategory(data: any, actorId: string) {
    if (!this.tenantId) throw new Error("Tenant context required");

    const newCategory = await prisma.category.create({
      data: {
        tenantId: this.tenantId,
        name: data.name,
        slug: data.slug,
        description: data.description,
        parentId: data.parentId === "root" ? null : data.parentId,
        createdById: actorId,
        updatedById: actorId,
        seo: (data.metaTitle || data.metaDescription) ? {
          create: {
            title: data.metaTitle,
            description: data.metaDescription,
            createdById: actorId,
            updatedById: actorId
          }
        } : undefined
      }
    });

    const mediaOps = [];
    if (data.bannerUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: newCategory.id, type: "BANNER", url: data.bannerUrl, createdById: actorId, updatedById: actorId }
      }));
    }
    if (data.iconUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: newCategory.id, type: "ICON", url: data.iconUrl, createdById: actorId, updatedById: actorId }
      }));
    }
    if (mediaOps.length > 0) {
      await Promise.all(mediaOps);
    }

    return newCategory;
  }

  async updateCategory(id: string, data: any, actorId: string) {
    if (!this.tenantId) throw new Error("Tenant context required");

    const existing = await prisma.category.findFirst({
      where: { id, tenantId: this.tenantId, isDeleted: false }
    });

    if (!existing) throw new Error("Category not found");

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        parentId: data.parentId === "root" ? null : data.parentId,
        updatedById: actorId,
        seo: {
          upsert: {
            create: { title: data.metaTitle, description: data.metaDescription, createdById: actorId, updatedById: actorId },
            update: { title: data.metaTitle, description: data.metaDescription, updatedById: actorId }
          }
        }
      }
    });

    await prisma.categoryMedia.deleteMany({ where: { categoryId: id } });
    const mediaOps = [];
    if (data.bannerUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: id, type: "BANNER", url: data.bannerUrl, createdById: actorId, updatedById: actorId }
      }));
    }
    if (data.iconUrl) {
      mediaOps.push(prisma.categoryMedia.create({
        data: { categoryId: id, type: "ICON", url: data.iconUrl, createdById: actorId, updatedById: actorId }
      }));
    }
    if (mediaOps.length > 0) {
      await Promise.all(mediaOps);
    }

    return updated;
  }

  async deleteCategory(id: string, actorId: string) {
    if (!this.tenantId) throw new Error("Tenant context required");

    const existing = await prisma.category.findFirst({
      where: { id, tenantId: this.tenantId, isDeleted: false }
    });

    if (!existing) throw new Error("Category not found");

    await prisma.category.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        updatedById: actorId
      }
    });

    return { success: true };
  }
}
