"use client";

import React, { useState } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button, useToast, Form } from "@commercex/ui";
import { Loader2Icon, ArrowLeftIcon, SaveIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { createProductAction, updateProductAction } from "../../actions/product.actions";

// --- Sections ---
import { ProductBasicInfo } from "./sections/basic-info";
import { ProductPricing } from "./sections/pricing-card";
import { ProductInventory } from "./sections/inventory-card";
import { ProductSEO } from "./sections/seo-editor";
import { ProductMedia } from "./sections/media-manager";
import { ProductVariants } from "./sections/variant-builder";
import { ProductOrganization } from "./sections/organization";
import { ProductStatus } from "./sections/status";
import { ProductShippingTax, ProductRelatedMarketing, ProductAdvancedSettings } from "./sections/stubs";

export const productSchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: z.string().optional(),
  shortDescription: z.string().optional(),
  description: z.string().optional(),
  productType: z.string().optional(),
  productKind: z.string().optional(),

  // Status & Visibility & Scheduling
  status: z.string().optional(),
  visibility: z.string().optional(),
  publishedAt: z.string().optional(),
  scheduledAt: z.string().optional(),
  unpublishedAt: z.string().optional(),

  // Pricing
  price: z.string().optional(),
  compareAtPrice: z.string().optional(),
  costPrice: z.string().optional(),
  currencyId: z.string().optional(),
  taxIncluded: z.boolean().optional(),
  isTaxable: z.boolean().optional(),
  taxCategoryId: z.string().optional(),
  taxRateId: z.string().optional(),

  // Inventory
  sku: z.string().optional(),
  barcode: z.string().regex(/^[a-zA-Z0-9-]{8,14}$/, "Invalid Barcode format (Must be 8-14 alphanumeric characters)").optional().or(z.literal("")),
  trackInventory: z.boolean().optional(),
  inventoryPolicy: z.string().optional(),
  allowBackorder: z.boolean().optional(),
  allowPreorder: z.boolean().optional(),
  lowStockThreshold: z.string().optional(),
  // For simple products with warehouse tracking:
  warehouseStock: z.array(z.object({
    warehouseId: z.string(),
    quantity: z.string(),
    reorderLevel: z.string().optional(),
    reorderQuantity: z.string().optional()
  })).optional(),

  // Taxonomy
  categoryId: z.string().optional(),
  secondaryCategoryIds: z.array(z.string()).optional(),
  collectionIds: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  brandId: z.string().optional(),

  // Shipping
  requiresShipping: z.boolean().optional(),
  weight: z.string().optional(),
  length: z.string().optional(),
  width: z.string().optional(),
  height: z.string().optional(),
  isFragile: z.boolean().optional(),
  isHazardous: z.boolean().optional(),
  shippingPackageId: z.string().optional(),
  shippingProviderId: z.string().optional(),
  shippingMethodId: z.string().optional(),

  // Related Marketing
  relatedProductIds: z.array(z.string()).optional(),
  upsellProductIds: z.array(z.string()).optional(),
  crossSellProductIds: z.array(z.string()).optional(),
  fbtProductIds: z.array(z.string()).optional(),
  replacementProductIds: z.array(z.string()).optional(),

  // Advanced / Meta
  customFields: z.array(z.object({
    key: z.string(),
    value: z.string()
  })).optional(),
  metadata: z.array(z.object({
    key: z.string(),
    value: z.string()
  })).optional(),

  // SEO
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  seoKeywords: z.string().optional(),
  canonicalUrl: z.string().optional(),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  ogImage: z.string().optional(),
  twitterTitle: z.string().optional(),
  twitterDescription: z.string().optional(),
  twitterImage: z.string().optional(),

  // Media
  images: z.array(z.object({
    id: z.string().optional(),
    url: z.string(),
    altText: z.string().optional(),
    caption: z.string().optional(),
    title: z.string().optional()
  })).optional(),
  videos: z.array(z.object({
    id: z.string().optional(),
    url: z.string(),
    title: z.string().optional(),
    caption: z.string().optional()
  })).optional(),
  documents: z.array(z.object({
    id: z.string().optional(),
    url: z.string(),
    title: z.string(),
    description: z.string().optional()
  })).optional(),
  threeDAssets: z.array(z.object({
    id: z.string().optional(),
    url: z.string(),
    title: z.string().optional()
  })).optional(),

  // Variants
  variants: z.array(z.object({
    id: z.string().optional(),
    name: z.string(),
    price: z.string(),
    compareAtPrice: z.string().optional(),
    costPrice: z.string().optional(),
    sku: z.string(),
    barcode: z.string().regex(/^[a-zA-Z0-9-]{8,14}$/, "Invalid Barcode format").optional().or(z.literal("")),
    imageId: z.string().optional(),
    attributes: z.record(z.string()), // mapping of attributeName -> value
    warehouseStock: z.array(z.object({
      warehouseId: z.string(),
      quantity: z.string()
    })).optional()
  })).optional()
}).superRefine((data, ctx) => {
  const price = parseFloat(data.price || "0");
  const compareAtPrice = data.compareAtPrice ? parseFloat(data.compareAtPrice) : null;
  const costPrice = data.costPrice ? parseFloat(data.costPrice) : null;

  if (price < 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Price cannot be negative",
      path: ["price"]
    });
  }

  if (compareAtPrice !== null && compareAtPrice < price) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Compare at price must be greater than or equal to price",
      path: ["compareAtPrice"]
    });
  }

  if (costPrice !== null && costPrice < 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Cost price cannot be negative",
      path: ["costPrice"]
    });
  }
});

export type ProductFormValues = z.infer<typeof productSchema>;

interface ProductFormProps {
  initialData?: any;
  mode: "create" | "edit";
  categories?: any[];
  brands?: any[];
  currencies?: any[];
  taxCategories?: any[];
  taxRates?: any[];
  warehouses?: any[];
  attributes?: any[];
  collections?: any[];
  tags?: any[];
  productsList?: any[]; // for related products
  statusMasters?: any[];
  visibilityMasters?: any[];
  productTypes?: any[];
  shippingProviders?: any[];
  shippingMethods?: any[];
  shippingPackages?: any[];
}

export function ProductForm({
  initialData,
  mode,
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
}: ProductFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  const methods = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: initialData || {
      name: "",
      slug: "",
      shortDescription: "",
      description: "",
      status: "DRAFT",
      visibility: "VISIBLE",
      productType: "PHYSICAL",
      productKind: "SIMPLE",
      price: "0.00",
      compareAtPrice: "",
      costPrice: "",
      currencyId: "",
      taxIncluded: false,
      taxCategoryId: "",
      taxRateId: "",
      sku: "",
      barcode: "",
      trackInventory: true,
      inventoryQuantity: "0",
      categoryId: "",
      brandId: "",
      seoTitle: "",
      seoDescription: "",
      images: [],
      videos: [],
      documents: [],
      threeDAssets: [],
      variants: [],
      customFields: [],
      metadata: []
    }
  });

  const onSubmit = async (values: ProductFormValues) => {
    setIsSaving(true);
    try {
      const res = mode === "create"
        ? await createProductAction(values as any)
        : await updateProductAction(initialData.id, values as any);

      if (res.success) {
        toast({ title: "Success", description: `Product ${mode === "create" ? "created" : "updated"} successfully!` });
        if (mode === "create" && res.data?.slug) {
          router.push(`/products/${res.data.slug}`);
        } else {
          router.refresh();
        }
      } else {
        toast({ title: "Error", description: res.error || "Operation failed", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Form {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-6">

        {/* Sticky Header */}
        <div className="sticky top-0 z-40 flex items-center justify-between px-4 py-4 -mx-4 bg-background/80 backdrop-blur-md border-b">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" size="icon" type="button" onClick={() => router.push('/products')}>
              <ArrowLeftIcon className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                {mode === "create" ? "Create Product" : initialData?.name}
              </h1>
              {mode === "edit" && (
                <div className="text-sm text-muted-foreground flex items-center space-x-2 mt-1">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${initialData?.status === 'PUBLISHED' ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-400' :
                      'border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400'
                    }`}>
                    {initialData?.status}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="flex space-x-3">
            <Button variant="outline" type="button" onClick={() => router.push('/products')}>
              Discard
            </Button>
            <Button type="button" variant="secondary" disabled={isSaving} onClick={() => methods.handleSubmit((v) => onSubmit({ ...v, status: 'PUBLISHED' } as any))()}>
              Save & Publish
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : <SaveIcon className="mr-2 h-4 w-4" />}
              Save
            </Button>
          </div>
        </div>

        {/* Form Body - 2 Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-20">

          {/* Main Column */}
          <div className="lg:col-span-2 space-y-8">
            <ProductBasicInfo productTypes={productTypes} />
            <ProductMedia />
            <ProductPricing currencies={currencies} taxCategories={taxCategories} taxRates={taxRates} />
            <ProductInventory warehouses={warehouses} />
            <ProductVariants attributes={attributes} warehouses={warehouses} />
            <ProductAdvancedSettings />
          </div>

          {/* Sidebar Column */}
          <div className="space-y-6">
            <ProductStatus statusMasters={statusMasters} visibilityMasters={visibilityMasters} />
            <ProductOrganization
              categories={categories}
              brands={brands}
              collections={collections}
              tags={tags}
            />
            <ProductShippingTax
              shippingProviders={shippingProviders}
              shippingMethods={shippingMethods}
              shippingPackages={shippingPackages}
            />
            <ProductSEO />
            <ProductRelatedMarketing productsList={productsList} />
            <ProductAdvancedSettings />
          </div>

        </div>
      </form>
    </Form>
  );
}
