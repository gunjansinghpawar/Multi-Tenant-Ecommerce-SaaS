import { BaseService } from './base.service';
import { ProductRepository } from '@commercex/repositories';
import { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '@commercex/database';

export class ProductService extends BaseService {
  private productRepository: ProductRepository;

  constructor(tenantId?: string) {
    super(tenantId);
    this.productRepository = new ProductRepository(tenantId);
  }

  async getProducts(args?: Prisma.ProductFindManyArgs) {
    return this.productRepository.findMany({
      orderBy: { createdAt: 'desc' },
      ...args,
    });
  }

  async getProductCount() {
    return this.productRepository.count();
  }

  async getProductById(id: string) {
    return this.productRepository.findById(id);
  }

  async getProductBySlug(slug: string) {
    if (!this.tenantId) throw new Error("Tenant context required to fetch product by slug");
    return this.productRepository.findBySlug(slug, this.tenantId);
  }

  async generateUniqueSlug(baseSlug: string, existingProductId?: string): Promise<string> {
    if (!this.tenantId) throw new Error("Tenant context required");
    let slug = baseSlug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9 -]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");

    const existing = await prisma.product.findUnique({
      where: {
        tenantId_slug: { tenantId: this.tenantId, slug }
      }
    });

    if (existing && (!existingProductId || existing.id !== existingProductId)) {
      throw new Error(`The slug "${slug}" is already in use. Please use a unique name or manually specify a unique slug.`);
    }

    return slug;
  }

  async createProduct(data: any, actorId: string) {
    if (!this.tenantId) throw new Error("Tenant context required");
    const tenantId = this.tenantId;

    const parsedPrice = parseFloat(data.price || "0");
    const finalSlug = await this.generateUniqueSlug(data.slug || data.name);

    // 1. Create Base Product
    const newProduct = await prisma.product.create({
      data: {
        tenantId,
        storeId: data.storeId || null,
        name: data.name,
        slug: finalSlug,
        shortDescription: data.shortDescription || null,
        description: data.description || null,
        productType: data.productType || "PHYSICAL",
        productKind: data.productKind || "SIMPLE",
        visibility: data.visibility || "VISIBLE",
        price: parsedPrice,
        compareAtPrice: data.compareAtPrice ? parseFloat(data.compareAtPrice) : null,
        costPrice: data.costPrice ? parseFloat(data.costPrice) : null,
        status: data.status || 'DRAFT',
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : null,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
        unpublishedAt: data.unpublishedAt ? new Date(data.unpublishedAt) : null,
        categoryId: data.categoryId || null,
        brandId: data.brandId || null,
        currencyId: data.currencyId || null,
        taxIncluded: data.taxIncluded || false,
        isTaxable: data.isTaxable !== undefined ? data.isTaxable : true,
        taxCategoryId: data.taxCategoryId || null,
        taxRateId: data.taxRateId || null,
        createdById: actorId,
        inventoryTracking: data.trackInventory || false,

        // Shipping
        requiresShipping: data.requiresShipping || false,
        weight: data.weight ? parseFloat(data.weight) : null,
        length: data.length ? parseFloat(data.length) : null,
        width: data.width ? parseFloat(data.width) : null,
        height: data.height ? parseFloat(data.height) : null,
        isFragile: data.isFragile || false,
        isHazardous: data.isHazardous || false,
        shippingPackageId: data.shippingPackageId || null,
        shippingProviderId: data.shippingProviderId || null,
        shippingMethodId: data.shippingMethodId || null,

        // Meta
        customFields: data.customFields || [],
        metadata: data.metadata || [],

        ...(data.seoTitle || data.seoDescription || data.seoKeywords || data.canonicalUrl || data.ogTitle || data.ogDescription || data.ogImage || data.twitterTitle || data.twitterDescription || data.twitterImage ? {
          seo: {
            create: {
              title: data.seoTitle || null,
              description: data.seoDescription || null,
              keywords: data.seoKeywords || null,
              canonicalUrl: data.canonicalUrl || null,
              ogTitle: data.ogTitle || null,
              ogDescription: data.ogDescription || null,
              ogImage: data.ogImage || null,
              twitterTitle: data.twitterTitle || null,
              twitterDescription: data.twitterDescription || null,
              twitterImage: data.twitterImage || null,
              createdById: actorId
            }
          }
        } : {}),
        ...(data.images?.length > 0 ? {
          images: { create: data.images.map((media: any, index: number) => ({ url: media.url, altText: media.altText || null, title: media.title || null, caption: media.caption || null, sortOrder: index, createdById: actorId })) }
        } : {})
      }
    });

    await this.syncVariantsAndInventory(newProduct.id, tenantId, actorId, data);
    await this.syncTaxonomy(newProduct.id, tenantId, actorId, data);
    await this.syncProductRelations(newProduct.id, data);

    return newProduct;
  }

  async updateProduct(id: string, data: any, actorId: string) {
    if (!this.tenantId) throw new Error("Tenant context required");
    const tenantId = this.tenantId;

    const existing = await prisma.product.findFirst({
      where: { tenantId, id }
    });

    if (!existing) {
      throw new Error("Product not found or unauthorized");
    }

    const parsedPrice = parseFloat(data.price || "0");
    const finalSlug = await this.generateUniqueSlug(data.slug || data.name, id);

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        slug: finalSlug,
        shortDescription: data.shortDescription || null,
        description: data.description || null,
        productType: data.productType || existing.productType,
        productKind: data.productKind || existing.productKind,
        visibility: data.visibility || existing.visibility,
        price: parsedPrice,
        status: data.status,
        updatedById: actorId,
        inventoryTracking: data.trackInventory,
      }
    });

    await this.syncVariantsAndInventory(id, tenantId, actorId, data);
    await this.syncTaxonomy(id, tenantId, actorId, data);
    await this.syncProductRelations(id, data);

    return updatedProduct;
  }

  async deleteProduct(id: string) {
    return this.productRepository.update(id, { 
      isDeleted: true,
      deletedAt: new Date(),
      deleteReason: "Deleted via API"
    });
  }

  private async syncTaxonomy(productId: string, tenantId: string, userId: string, data: any) {
    if (data.secondaryCategoryIds) {
      await prisma.product.update({
        where: { id: productId },
        data: { secondaryCategories: { set: data.secondaryCategoryIds.map((id: string) => ({ id })) } }
      });
    }

    if (data.tags) {
      const tagIdsToConnect = [];
      for (const tagName of data.tags) {
        if (!tagName || !tagName.trim()) continue;
        const normalizedName = tagName.trim();
        let tag = await prisma.productTag.findFirst({
          where: { tenantId, name: { equals: normalizedName, mode: 'insensitive' } }
        });
        if (!tag) {
          tag = await prisma.productTag.create({ data: { tenantId, name: normalizedName, createdById: userId } });
        }
        tagIdsToConnect.push({ id: tag.id });
      }
      await prisma.product.update({
        where: { id: productId },
        data: { tags: { set: tagIdsToConnect } }
      });
    }
  }

  private async syncVariantsAndInventory(productId: string, tenantId: string, userId: string, data: any) {
    let variantsToProcess = [];
    if (data.productKind === "SIMPLE") {
      variantsToProcess = [{
        id: data.variants?.[0]?.id,
        name: "Default Title",
        sku: data.sku || `SKU-${Date.now()}`,
        barcode: data.barcode || null,
        price: data.price,
        compareAtPrice: data.compareAtPrice,
        costPrice: data.costPrice,
        warehouseStock: data.warehouseStock || [],
        attributes: []
      }];
    } else {
      variantsToProcess = data.variants || [];
    }

    const existingVariantIds = variantsToProcess.filter((v: any) => v.id).map((v: any) => v.id);

    await prisma.productVariant.updateMany({
      where: { productId, id: { notIn: existingVariantIds } },
      data: { isDeleted: true, deletedAt: new Date(), updatedById: userId }
    });

    for (const vData of variantsToProcess) {
      let variantId = vData.id;
      if (variantId) {
        await prisma.productVariant.update({
          where: { id: variantId },
          data: {
            name: vData.name,
            sku: vData.sku,
            barcode: vData.barcode || null,
            price: parseFloat(vData.price || "0"),
            updatedById: userId
          }
        });
      } else {
        const newVar = await prisma.productVariant.create({
          data: {
            productId,
            name: vData.name,
            sku: vData.sku || `SKU-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            price: parseFloat(vData.price || "0"),
            createdById: userId
          }
        });
        variantId = newVar.id;
      }

      if (data.trackInventory && vData.warehouseStock) {
        for (const wStock of vData.warehouseStock) {
          const qty = parseInt(wStock.quantity || "0");
          let invItem = await prisma.inventoryItem.findUnique({
            where: { warehouseId_variantId: { warehouseId: wStock.warehouseId, variantId } }
          });
          if (!invItem) {
            invItem = await prisma.inventoryItem.create({
              data: { warehouseId: wStock.warehouseId, variantId, quantity: 0, createdById: userId }
            });
            if (qty > 0) {
              await prisma.inventoryMovement.create({
                data: { inventoryItemId: invItem.id, quantity: qty, type: "ADJUSTMENT", createdById: userId }
              });
              await prisma.inventoryItem.update({ where: { id: invItem.id }, data: { quantity: qty } });
            }
          } else {
            const diff = qty - invItem.quantity;
            await prisma.inventoryItem.update({
              where: { id: invItem.id },
              data: {
                quantity: qty,
                updatedById: userId,
                ...(diff !== 0 ? { movements: { create: { quantity: diff, type: "ADJUSTMENT", createdById: userId } } } : {})
              }
            });
          }
        }
      }
    }
  }

  private async syncProductRelations(productId: string, data: any) {
    await prisma.productRelation.deleteMany({ where: { productId } });
    const relationsToCreate: any[] = [];
    const addedSet = new Set<string>();

    const addRelation = (idList: any, type: string) => {
      if (idList && Array.isArray(idList)) {
        idList.forEach((id: string) => {
          if (id && id !== productId) {
            const uniqueKey = `${id}-${type}`;
            if (!addedSet.has(uniqueKey)) {
              relationsToCreate.push({ productId, relatedId: id, type });
              addedSet.add(uniqueKey);
            }
          }
        });
      }
    };

    addRelation(data.relatedProductIds, "RELATED");
    addRelation(data.upsellProductIds, "UPSELL");
    addRelation(data.crossSellProductIds, "CROSS_SELL");
    addRelation(data.fbtProductIds, "FBT");

    if (relationsToCreate.length > 0) {
      await prisma.productRelation.createMany({ data: relationsToCreate, skipDuplicates: true });
    }
  }
}
