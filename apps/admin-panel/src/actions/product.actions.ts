"use server";

import { createServerSupabaseClient } from "@commercex/auth";
import { cookies } from "next/headers";
import { prisma } from "@commercex/database";


// Advanced Slug Generator
async function generateUniqueSlug(tenantId: string, baseSlug: string, existingProductId?: string): Promise<string> {
  let slug = baseSlug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9 -]/g, "") // Remove invalid characters
    .replace(/\s+/g, "-")        // Replace spaces with -
    .replace(/-+/g, "-");        // Replace multiple - with single -

  const existing = await prisma.product.findUnique({
    where: {
      tenantId_slug: { tenantId, slug }
    }
  });

  if (existing && (!existingProductId || existing.id !== existingProductId)) {
    throw new Error(`The slug "${slug}" is already in use. Please use a unique name or manually specify a unique slug.`);
  }

  return slug;
}


export interface GetProductsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  productType?: string;
  categoryId?: string;
  brandId?: string;
  vendorId?: string;
  visibility?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  includeDeleted?: boolean;
}

export async function getProductsAction(params: GetProductsParams = {}) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) {
      return { success: false, error: "Access Denied: You do not have any associated stores." };
    }

    const tenantId = dbUser.memberships[0].tenantId;

    const page = params.page || 1;
    const pageSize = params.pageSize || 10;
    const skip = (page - 1) * pageSize;

    // Build Where Clause
    const where: any = { tenantId };
    if (!params.includeDeleted) {
      where.isDeleted = false;
    }

    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { sku: { contains: params.search, mode: 'insensitive' } },
        { barcode: { contains: params.search, mode: 'insensitive' } },
        { slug: { contains: params.search, mode: 'insensitive' } }
      ];
    }

    if (params.status) where.status = params.status;
    if (params.productType) where.productType = params.productType;
    if (params.categoryId) where.categoryId = params.categoryId;
    if (params.brandId) where.brandId = params.brandId;
    if (params.vendorId) where.vendorId = params.vendorId;
    if (params.visibility) where.visibility = params.visibility;

    if (params.minPrice || params.maxPrice) {
      where.price = {};
      if (params.minPrice) where.price.gte = params.minPrice;
      if (params.maxPrice) where.price.lte = params.maxPrice;
    }

    // Build Order By
    let orderBy: any = { createdAt: 'desc' };
    if (params.sort) {
      const [field, direction] = params.sort.split(':');
      const validSortFields = ['name', 'price', 'createdAt', 'updatedAt', 'status', 'sku'];
      if (validSortFields.includes(field)) {
        orderBy = { [field]: direction === 'asc' ? 'asc' : 'desc' };
      }
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { name: true } },
          images: {
            orderBy: { sortOrder: 'asc' },
            take: 1
          },
          variants: {
            include: { inventory: true }
          }
        },
        orderBy,
        skip,
        take: pageSize
      }),
      prisma.product.count({ where })
    ]);

    const formattedProducts = products.map((product: any) => {
      // Sum inventory across all variants
      const totalInventory = product.variants.reduce((sum: number, variant: any) => {
        return sum + (variant.inventory?.available || 0);
      }, 0);

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        sku: product.variants?.[0]?.sku || '',
        category: product.category?.name || 'Uncategorized',
        type: product.productType || 'PHYSICAL',
        price: product.price ? product.price.toString() : "0.00",
        inventory: totalInventory,
        status: product.status,
        updatedAt: product.updatedAt,
        imageUrl: product.images?.[0]?.url || null,
        isDeleted: product.isDeleted
      };
    });

    const totalPages = Math.ceil(total / pageSize);

    return {
      success: true,
      data: formattedProducts,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      }
    };
  } catch (error: any) {
    console.error("Failed to get products:", error);
    return { success: false, error: error.message || "Failed to get products" };
  }
}

export async function getProductByIdAction(productId: string) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) {
      return { success: false, error: "Access Denied" };
    }

    const tenantId = dbUser.memberships[0].tenantId;

    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(productId);

    const product = await prisma.product.findFirst({
      where: {
        tenantId,
        ...(isUuid ? { id: productId } : { slug: productId })
      },
      include: {
        variants: {
          include: { inventory: true }
        },
        seo: true,
        images: true
      }
    });

    if (!product || product.tenantId !== tenantId) {
      return { success: false, error: "Product not found or unauthorized" };
    }

    return { success: true, data: JSON.parse(JSON.stringify(product)) };
  } catch (error: any) {
    console.error("Failed to get product:", error);
    return { success: false, error: error.message || "Failed to get product" };
  }
}

export async function createProductAction(data: any) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) return { success: false, error: "Access Denied" };
    const tenantId = dbUser.memberships[0].tenantId;

    const parsedPrice = parseFloat(data.price || "0");
    const finalSlug = await generateUniqueSlug(tenantId, data.slug || data.name);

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
        status: data.status,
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
        createdById: dbUser.id,
        inventoryTracking: data.trackInventory,

        // Shipping
        requiresShipping: data.requiresShipping,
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
              createdById: dbUser.id
            }
          }
        } : {}),
        ...(data.images?.length > 0 ? {
          images: { create: data.images.map((media: any, index: number) => ({ url: media.url, altText: media.altText || null, title: media.title || null, caption: media.caption || null, sortOrder: index, createdById: dbUser.id })) }
        } : {}),
        ...(data.videos?.length > 0 ? {
          videos: { create: data.videos.map((media: any, index: number) => ({ url: media.url, title: media.title || null, caption: media.caption || null, sortOrder: index, createdById: dbUser.id })) }
        } : {}),
        ...(data.documents?.length > 0 ? {
          documents: { create: data.documents.map((media: any, index: number) => ({ url: media.url, title: media.title, description: media.description || null, sortOrder: index, createdById: dbUser.id })) }
        } : {}),
        ...(data.threeDAssets?.length > 0 ? {
          threeDAssets: { create: data.threeDAssets.map((media: any, index: number) => ({ url: media.url, title: media.title || null, sortOrder: index, createdById: dbUser.id })) }
        } : {})
      }
    });

    // 2. Handle Variants & Inventory
    await syncVariantsAndInventory(newProduct.id, tenantId, dbUser.id, data);

    // 3. Handle Taxonomy
    await syncTaxonomy(newProduct.id, tenantId, dbUser.id, data);

    // 4. Handle Relations
    await syncProductRelations(newProduct.id, data);

    return { success: true, data: JSON.parse(JSON.stringify(newProduct)) };
  } catch (error: any) {
    console.error("Failed to create product:", error);
    if (error.code === 'P2002') return { success: false, error: "A product with this slug or SKU already exists." };
    return { success: false, error: error.message || "Failed to create product" };
  }
}

export async function updateProductAction(productId: string, data: any) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) return { success: false, error: "Access Denied" };

    const tenantId = dbUser.memberships[0].tenantId;

    // Authorization Check
    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(productId);
    const existing = await prisma.product.findFirst({
      where: {
        tenantId,
        ...(isUuid ? { id: productId } : { slug: productId })
      }
    });

    if (!existing) {
      return { success: false, error: "Not authorized to update this product." };
    }

    productId = existing.id;

    const parsedPrice = parseFloat(data.price || "0");
    const finalSlug = await generateUniqueSlug(tenantId, data.slug || data.name, productId);

    // Update Base Product
    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: {
        storeId: data.storeId || null,
        name: data.name,
        slug: finalSlug,
        shortDescription: data.shortDescription || null,
        description: data.description || null,
        productType: data.productType || existing.productType,
        productKind: data.productKind || existing.productKind,
        visibility: data.visibility || existing.visibility,
        price: parsedPrice,
        compareAtPrice: data.compareAtPrice ? parseFloat(data.compareAtPrice) : null,
        costPrice: data.costPrice ? parseFloat(data.costPrice) : null,
        status: data.status,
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
        inventoryTracking: data.trackInventory,

        // Shipping
        requiresShipping: data.requiresShipping,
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

        updatedById: dbUser.id,
      }
    });

    // Handle Variants & Inventory Sync
    await syncVariantsAndInventory(productId, tenantId, dbUser.id, data);

    // Handle Taxonomy Sync
    await syncTaxonomy(productId, tenantId, dbUser.id, data);

    // Handle Relations Sync
    await syncProductRelations(productId, data);

    // Upsert SEO
    if (data.seoTitle || data.seoDescription || data.seoKeywords || data.canonicalUrl || data.ogTitle || data.ogDescription || data.ogImage || data.twitterTitle || data.twitterDescription || data.twitterImage) {
      await prisma.productSeo.upsert({
        where: { productId },
        create: {
          productId,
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
          createdById: dbUser.id
        },
        update: {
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
          updatedById: dbUser.id
        }
      });
    }

    // Sync Images
    if (data.images) {
      await prisma.productImage.deleteMany({ where: { productId } });
      if (data.images.length > 0) {
        await prisma.productImage.createMany({
          data: data.images.map((media: any, index: number) => ({ productId, url: media.url, altText: media.altText || null, caption: media.caption || null, title: media.title || null, sortOrder: index, createdById: dbUser.id }))
        });
      }
    }

    // Sync Videos
    if (data.videos) {
      await prisma.productVideo.deleteMany({ where: { productId } });
      if (data.videos.length > 0) {
        await prisma.productVideo.createMany({
          data: data.videos.map((media: any, index: number) => ({ productId, url: media.url, caption: media.caption || null, title: media.title || null, sortOrder: index, createdById: dbUser.id }))
        });
      }
    }

    // Sync Documents
    if (data.documents) {
      await prisma.productDocument.deleteMany({ where: { productId } });
      if (data.documents.length > 0) {
        await prisma.productDocument.createMany({
          data: data.documents.map((media: any, index: number) => ({ productId, url: media.url, title: media.title, description: media.description || null, sortOrder: index, createdById: dbUser.id }))
        });
      }
    }

    // Sync 3D Assets
    if (data.threeDAssets) {
      await prisma.product3DAsset.deleteMany({ where: { productId } });
      if (data.threeDAssets.length > 0) {
        await prisma.product3DAsset.createMany({
          data: data.threeDAssets.map((media: any, index: number) => ({ productId, url: media.url, title: media.title || null, sortOrder: index, createdById: dbUser.id }))
        });
      }
    }

    return { success: true, data: JSON.parse(JSON.stringify(updatedProduct)) };
  } catch (error: any) {
    console.error("Failed to update product:", error);
    if (error.code === 'P2002') return { success: false, error: "A product with this slug or SKU already exists." };
    return { success: false, error: error.message || "Failed to update product" };
  }
}

// -------------------------------------------------------------
// Helper: Sync Taxonomy (Secondary Categories, Collections, Tags)
// -------------------------------------------------------------
async function syncTaxonomy(productId: string, tenantId: string, userId: string, data: any) {
  // 1. Secondary Categories
  if (data.secondaryCategoryIds) {
    // We can use Prisma 'set' directly if we update the product
    await prisma.product.update({
      where: { id: productId },
      data: {
        secondaryCategories: {
          set: data.secondaryCategoryIds.map((id: string) => ({ id }))
        }
      }
    });
  }

  // 2. Collections
  if (data.collectionIds) {
    await prisma.product.update({
      where: { id: productId },
      data: {
        collections: {
          set: data.collectionIds.map((id: string) => ({ id }))
        }
      }
    });
  }

  // 3. Tags (Find or Create)
  if (data.tags) {
    const tagIdsToConnect = [];
    for (const tagName of data.tags) {
      if (!tagName || !tagName.trim()) continue;
      const normalizedName = tagName.trim();

      let tag = await prisma.productTag.findFirst({
        where: { tenantId, name: { equals: normalizedName, mode: 'insensitive' } }
      });

      if (!tag) {
        tag = await prisma.productTag.create({
          data: { tenantId, name: normalizedName, createdById: userId }
        });
      }
      tagIdsToConnect.push({ id: tag.id });
    }

    await prisma.product.update({
      where: { id: productId },
      data: {
        tags: {
          set: tagIdsToConnect
        }
      }
    });
  }
}

// -------------------------------------------------------------
// Helper: Sync Variants, Attributes, and Multi-Warehouse Stock
// -------------------------------------------------------------
async function syncVariantsAndInventory(productId: string, tenantId: string, userId: string, data: any) {
  // Normalize variations based on SIMPLE vs VARIABLE
  let variantsToProcess = [];

  if (data.productKind === "SIMPLE") {
    variantsToProcess = [{
      id: data.variants?.[0]?.id, // Check if updating existing
      name: "Default Title",
      sku: data.sku || `SKU-${Date.now()}`,
      barcode: data.barcode || null,
      price: data.price,
      compareAtPrice: data.compareAtPrice,
      costPrice: data.costPrice,
      warehouseStock: data.warehouseStock || [],
      attributes: [] // No attributes for simple product
    }];
  } else {
    variantsToProcess = data.variants || [];
  }

  const existingVariantIds = variantsToProcess.filter((v: any) => v.id).map((v: any) => v.id);

  // 1. Soft-delete removed variants
  await prisma.productVariant.updateMany({
    where: { productId, id: { notIn: existingVariantIds } },
    data: { isDeleted: true, deletedAt: new Date(), updatedById: userId }
  });

  // 2. Process Each Variant
  for (const vData of variantsToProcess) {
    let variantId = vData.id;

    // Create or Update Variant
    if (variantId) {
      await prisma.productVariant.update({
        where: { id: variantId },
        data: {
          name: vData.name,
          sku: vData.sku,
          barcode: vData.barcode || null,
          price: parseFloat(vData.price || "0"),
          compareAtPrice: vData.compareAtPrice ? parseFloat(vData.compareAtPrice) : null,
          costPrice: vData.costPrice ? parseFloat(vData.costPrice) : null,
          updatedById: userId
        }
      });
    } else {
      const newVar = await prisma.productVariant.create({
        data: {
          productId,
          name: vData.name,
          sku: vData.sku || `SKU-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          barcode: vData.barcode || null,
          price: parseFloat(vData.price || "0"),
          compareAtPrice: vData.compareAtPrice ? parseFloat(vData.compareAtPrice) : null,
          costPrice: vData.costPrice ? parseFloat(vData.costPrice) : null,
          createdById: userId
        }
      });
      variantId = newVar.id;
    }

    // 3. Sync Attributes (For Variable Products)
    if (vData.attributes && vData.attributes.length > 0) {
      // Clear old
      await prisma.productVariantAttributeValue.deleteMany({ where: { variantId } });

      for (const attr of vData.attributes) {
        // Find or create ProductAttributeValue
        let attrVal = await prisma.productAttributeValue.findFirst({
          where: { productId, attributeId: attr.attributeId, value: attr.value }
        });

        if (!attrVal) {
          attrVal = await prisma.productAttributeValue.create({
            data: { productId, attributeId: attr.attributeId, value: attr.value, createdById: userId }
          });
        }

        // Link
        await prisma.productVariantAttributeValue.create({
          data: { variantId, attributeValueId: attrVal.id }
        });
      }
    }

    // 4. Sync Multi-Warehouse Inventory (Ledgering logic)
    if (data.trackInventory && vData.warehouseStock) {
      for (const wStock of vData.warehouseStock) {
        const qty = parseInt(wStock.quantity || "0");
        const rLvl = parseInt(wStock.reorderLevel || "0");
        const rQty = parseInt(wStock.reorderQuantity || "0");

        // Find existing inventory item for this warehouse + variant
        let invItem = await prisma.inventoryItem.findUnique({
          where: { warehouseId_variantId: { warehouseId: wStock.warehouseId, variantId } }
        });

        if (!invItem) {
          invItem = await prisma.inventoryItem.create({
            data: {
              warehouseId: wStock.warehouseId,
              variantId,
              quantity: 0, // Starts at 0, updated via movement
              reorderLevel: rLvl,
              reorderQuantity: rQty,
              createdById: userId
            }
          });

          // Create initial opening stock movement if qty > 0
          if (qty > 0) {
            await prisma.inventoryMovement.create({
              data: {
                inventoryItemId: invItem.id,
                quantity: qty,
                type: "ADJUSTMENT",
                referenceId: "OPENING_STOCK",
                createdById: userId
              }
            });
            await prisma.inventoryItem.update({
              where: { id: invItem.id },
              data: { quantity: qty }
            });
          }
        } else {
          const diff = qty - invItem.quantity;
          await prisma.inventoryItem.update({
            where: { id: invItem.id },
            data: {
              reorderLevel: rLvl,
              reorderQuantity: rQty,
              quantity: qty, // Apply the actual new quantity
              updatedById: userId,
              ...(diff !== 0 ? {
                movements: {
                  create: {
                    quantity: diff,
                    type: "ADJUSTMENT",
                    createdById: userId
                  }
                }
              } : {})
            }
          });
        }
      }
    }
  }
}

// -------------------------------------------------------------
// Helper: Sync Product Relations (Related, Upsell, Cross-Sell)
// -------------------------------------------------------------
async function syncProductRelations(productId: string, data: any) {
  // First, delete all existing relations where this product is the origin
  await prisma.productRelation.deleteMany({
    where: { productId }
  });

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
  addRelation(data.replacementProductIds, "REPLACEMENT");

  if (relationsToCreate.length > 0) {
    await prisma.productRelation.createMany({
      data: relationsToCreate,
      skipDuplicates: true
    });
  }
}

export async function deleteProductAction(productId: string) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) {
      return { success: false, error: "Access Denied" };
    }

    const tenantId = dbUser.memberships[0].tenantId;

    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(productId);

    const product = await prisma.product.findFirst({
      where: {
        tenantId,
        ...(isUuid ? { id: productId } : { slug: productId })
      }
    });

    if (!product || product.tenantId !== tenantId) {
      return { success: false, error: "Product not found or unauthorized" };
    }

    // Soft delete
    await prisma.product.update({
      where: { id: product.id },
      data: { isDeleted: true, deletedAt: new Date(), deleteReason: "User deleted via dashboard" }
    });

    return { success: true };
  } catch (error: any) {
    console.error("Failed to delete product:", error);
    return { success: false, error: error.message || "Failed to delete product" };
  }
}

export async function getProductPreDeleteMetadata(productId: string) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) {
      return { success: false, error: "Access Denied" };
    }

    const tenantId = dbUser.memberships[0].tenantId;
    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(productId);

    const product = await prisma.product.findFirst({
      where: {
        tenantId,
        ...(isUuid ? { id: productId } : { slug: productId })
      },
      include: {
        variants: { include: { inventory: true } }
      }
    });

    if (!product || product.tenantId !== tenantId) {
      return { success: false, error: "Product not found or unauthorized" };
    }

    const variantCount = product.variants.length;
    let inventoryCount = 0;
    
    // Check inventory
    inventoryCount = product.variants.reduce((acc, v) => acc + (v.inventory?.available || 0), 0);

    // Check order references
    const orderReferencesCount = await prisma.orderItem.count({
      where: { productId: product.id }
    });

    return { 
      success: true, 
      data: {
        name: product.name,
        sku: product.variants[0]?.sku || '',
        variantCount,
        inventoryCount,
        orderReferencesCount
      } 
    };
  } catch (error: any) {
    console.error("Failed to get pre-delete metadata:", error);
    return { success: false, error: error.message || "Failed to get pre-delete metadata" };
  }
}

export async function restoreProductAction(productId: string) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) {
      return { success: false, error: "Access Denied" };
    }

    const tenantId = dbUser.memberships[0].tenantId;
    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(productId);

    const product = await prisma.product.findFirst({
      where: {
        tenantId,
        ...(isUuid ? { id: productId } : { slug: productId })
      }
    });

    if (!product || product.tenantId !== tenantId) {
      return { success: false, error: "Product not found or unauthorized" };
    }

    // Restore
    await prisma.product.update({
      where: { id: product.id },
      data: { isDeleted: false, deletedAt: null, deleteReason: null }
    });

    return { success: true };
  } catch (error: any) {
    console.error("Failed to restore product:", error);
    return { success: false, error: error.message || "Failed to restore product" };
  }
}

export async function getProductFormDataAction(tenantId: string) {
  try {
    const categories = await prisma.category.findMany({ where: { tenantId } });
    const brands = await prisma.productBrand.findMany({ where: { tenantId } });
    const currencies = await prisma.currency.findMany({ orderBy: { code: 'asc' } });
    const taxCategories = await prisma.taxCategory.findMany();
    const taxRates = await prisma.taxRate.findMany();
    const warehouses = await prisma.warehouse.findMany({ where: { tenantId } });
    const attributes = await prisma.productAttribute.findMany({
      where: { tenantId },
      include: { values: true }
    });
    const collections = await prisma.productCollection.findMany({ where: { tenantId } });
    const tags = await prisma.productTag.findMany({ where: { tenantId } });
    const productsList = await prisma.product.findMany({
      where: { tenantId, isDeleted: false },
      select: { id: true, name: true, slug: true }
    });
    const statusMasters = await prisma.productStatusMaster.findMany({
      where: { isDeleted: false },
      orderBy: { sortOrder: 'asc' }
    });
    const visibilityMasters = await prisma.catalogVisibility.findMany({
      where: { isDeleted: false },
      orderBy: { sortOrder: 'asc' }
    });
    const productTypes = await prisma.productType.findMany({
      where: { isDeleted: false, status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' }
    });
    const shippingProviders = await prisma.shippingProviderMaster.findMany({ where: { isDeleted: false } });
    const shippingMethods = await prisma.shippingMethodMaster.findMany({ where: { isDeleted: false } });
    const shippingPackages = await prisma.shippingPackageType.findMany({ where: { isDeleted: false } });

    return {
      success: true,
      data: {
        categories,
        brands,
        currencies,
        taxCategories,
        taxRates,
        warehouses,
        attributes,
        collections,
        tags,
        productsList,
        statusMasters,
        visibilityMasters,
        productTypes,
        shippingProviders,
        shippingMethods,
        shippingPackages
      }
    };
  } catch (error: any) {
    console.error("Failed to get product form data:", error);
    return { success: false, error: error.message || "Failed to fetch form data" };
  }
}
