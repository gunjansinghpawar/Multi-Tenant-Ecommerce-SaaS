import React from "react";
import { prisma } from "@commercex/database";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@commercex/auth";
import { notFound } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, Badge, Button, Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@commercex/ui";
import Link from "next/link";
import { EditIcon, ExternalLinkIcon, CalendarIcon, UserIcon, CheckCircleIcon, ArrowLeftIcon } from "lucide-react";
import Image from "next/image";

export default async function ViewProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const cookieStore = await cookies();
  const client = createServerSupabaseClient(cookieStore);
  const { data: { user } } = await client.auth.getUser();

  if (!user) return notFound();

  const dbUser = await prisma.user.findUnique({
    where: { email: user.email },
    include: { memberships: true }
  });

  if (!dbUser || dbUser.memberships.length === 0) return notFound();

  const tenantId = dbUser.memberships[0].tenantId;

  const product = await prisma.product.findFirst({
    where: { 
      tenantId,
      slug: resolvedParams.slug
    },
    include: {
      variants: { include: { attributeValues: { include: { attributeValue: { include: { attribute: true } } } }, inventory: true } },
      seo: true,
      images: { orderBy: { sortOrder: 'asc' } },
      videos: { orderBy: { sortOrder: 'asc' } },
      documents: true,
      threeDAssets: true,
      category: true,
      secondaryCategories: true,
      collections: true,
      tags: true,
      brand: true
    }
  });

  if (!product || product.tenantId !== tenantId) return notFound();

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'ACTIVE': return 'default';
      case 'DRAFT': return 'secondary';
      case 'ARCHIVED': return 'outline';
      case 'OUT_OF_STOCK': return 'destructive';
      default: return 'outline';
    }
  };

  const primaryImage = product.images.length > 0 ? product.images[0].url : null;
  const symbol = '$'; // Currency relation doesn't exist on Product in Prisma

  return (
    <div className="flex flex-col space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/products">
            <Button variant="outline" size="icon" className="h-8 w-8">
              <ArrowLeftIcon className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              {product.name}
              <Badge variant={getStatusColor(product.status) as any}>{product.status}</Badge>
            </h1>
            <p className="text-sm text-muted-foreground">{product.slug}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">

          <Button asChild>
            <Link href={`/products/${product.slug}/edit`}>
              <EditIcon className="h-4 w-4 mr-2" />
              Edit Product
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content (Left) */}
        <div className="lg:col-span-2 space-y-6">
          
          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground">Product Type</h4>
                  <p className="mt-1">{product.productType}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground">Product Kind</h4>
                  <p className="mt-1">{product.productKind}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground">Brand</h4>
                  <p className="mt-1">{product.brand?.name || "None"}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground">Visibility</h4>
                  <p className="mt-1">{product.visibility}</p>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted-foreground">Short Description</h4>
                <p className="mt-1">{product.shortDescription || "No short description provided."}</p>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted-foreground">Description</h4>
                <div 
                  className="mt-1 prose prose-sm max-w-none text-foreground"
                  dangerouslySetInnerHTML={{ __html: product.description || "No description provided." }}
                />
              </div>
            </CardContent>
          </Card>

          {/* Media */}
          <Card>
            <CardHeader>
              <CardTitle>Media</CardTitle>
            </CardHeader>
            <CardContent>
              {product.images.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground bg-muted/30 rounded-md border border-dashed">
                  No images uploaded
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {product.images.map((img, i) => (
                    <div key={img.id} className="relative aspect-square rounded-md overflow-hidden border">
                      <Image
                        src={img.url}
                        alt={img.altText || `Product Image ${i + 1}`}
                        fill
                        className="object-cover"
                      />
                      {i === 0 && (
                        <div className="absolute top-2 left-2">
                          <Badge className="bg-primary/80 backdrop-blur-sm text-primary-foreground text-[10px] px-1.5 py-0">Primary</Badge>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Variants & Inventory */}
          {product.productKind === "VARIABLE" && product.variants.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Variants</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Variant</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead className="text-right">Available</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {product.variants.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-medium">
                          {v.name || v.attributeValues.map((av: any) => av.attributeValue?.value).filter(Boolean).join(" / ")}
                        </TableCell>
                        <TableCell>{v.sku || "-"}</TableCell>
                        <TableCell>{v.price ? `${symbol}${Number(v.price).toFixed(2)}` : "-"}</TableCell>
                        <TableCell className="text-right">
                          {v.inventory?.available || 0}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* SEO Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Search Engine Optimization</CardTitle>
            </CardHeader>
            <CardContent>
              {product.seo ? (
                <div className="bg-white dark:bg-slate-900 border p-4 rounded-md shadow-sm max-w-2xl">
                  <div className="text-sm text-muted-foreground flex items-center gap-2 mb-1">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-[10px]">G</span>
                    https://yoursite.com/products/{product.slug}
                  </div>
                  <h3 className="text-[#1a0dab] dark:text-[#8ab4f8] text-xl font-normal hover:underline cursor-pointer truncate">
                    {product.seo.title || product.name}
                  </h3>
                  <p className="text-[#4d5156] dark:text-[#9aa0a6] text-sm mt-1 line-clamp-2">
                    {product.seo.description || product.shortDescription || "No description set."}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No SEO settings configured.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar (Right) */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Pricing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <span className="text-sm text-muted-foreground">Price</span>
                <span className="font-medium text-lg">{symbol}{Number(product.price).toFixed(2)}</span>
              </div>
              {product.compareAtPrice && (
                <div className="flex justify-between items-center border-b pb-2">
                  <span className="text-sm text-muted-foreground">Compare At</span>
                  <span className="text-muted-foreground line-through">{symbol}{Number(product.compareAtPrice).toFixed(2)}</span>
                </div>
              )}
              {product.costPrice && (
                <div className="flex justify-between items-center pb-2">
                  <span className="text-sm text-muted-foreground">Cost per item</span>
                  <span>{symbol}{Number(product.costPrice).toFixed(2)}</span>
                </div>
              )}

              <div className="pt-2">
                <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Tax Settings</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tax Included</span>
                    <span>{product.taxIncluded ? "Yes" : "No"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Category</span>
                    <span>{product.taxCategoryId ? "Configured" : "Default"}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Organization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <span className="text-muted-foreground block mb-1">Primary Category</span>
                <span className="font-medium">{product.category?.name || "None"}</span>
              </div>
              
              {product.secondaryCategories.length > 0 && (
                <div>
                  <span className="text-muted-foreground block mb-1">Other Categories</span>
                  <div className="flex flex-wrap gap-1">
                    {product.secondaryCategories.map((c) => (
                      <Badge key={c.id} variant="secondary" className="font-normal">{c.name}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {product.collections.length > 0 && (
                <div>
                  <span className="text-muted-foreground block mb-1">Collections</span>
                  <div className="flex flex-wrap gap-1">
                    {product.collections.map((c) => (
                      <Badge key={c.id} variant="secondary" className="font-normal">{c.title}</Badge>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="text-muted-foreground block mb-1">Tags</span>
                <div className="flex flex-wrap gap-1">
                  {product.tags.length > 0 ? (
                    product.tags.map((t) => (
                      <Badge key={t.id} variant="outline" className="font-normal">{t.name}</Badge>
                    ))
                  ) : (
                    <span className="text-muted-foreground italic">No tags</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <CalendarIcon className="h-4 w-4 mt-0.5 text-muted-foreground" />
                <div className="text-sm">
                  <p className="font-medium">Created</p>
                  <p className="text-muted-foreground">{product.createdAt.toLocaleDateString()} at {product.createdAt.toLocaleTimeString()}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircleIcon className="h-4 w-4 mt-0.5 text-muted-foreground" />
                <div className="text-sm">
                  <p className="font-medium">Last Modified</p>
                  <p className="text-muted-foreground">{product.updatedAt.toLocaleDateString()} at {product.updatedAt.toLocaleTimeString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}
