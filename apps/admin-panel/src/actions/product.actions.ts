"use server";

import { fetchApi } from "../lib/api-client";
import { revalidatePath } from "next/cache";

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
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page.toString());
    if (params.pageSize) query.append('pageSize', params.pageSize.toString());
    if (params.search) query.append('search', params.search);
    if (params.status) query.append('status', params.status);
    if (params.productType) query.append('productType', params.productType);
    if (params.categoryId) query.append('categoryId', params.categoryId);
    if (params.brandId) query.append('brandId', params.brandId);
    if (params.vendorId) query.append('vendorId', params.vendorId);
    if (params.visibility) query.append('visibility', params.visibility);
    if (params.minPrice) query.append('minPrice', params.minPrice);
    if (params.maxPrice) query.append('maxPrice', params.maxPrice);
    if (params.sort) query.append('sort', params.sort);
    if (params.includeDeleted) query.append('includeDeleted', 'true');

    const response = await fetchApi(`/admin/products?${query.toString()}`);
    return { success: true, data: response.data, pagination: response.meta?.pagination };
  } catch (error: any) {
    console.error("Failed to get products:", error);
    return { success: false, error: error.message || "Failed to get products" };
  }
}

export async function getProductByIdAction(productId: string) {
  try {
    const response = await fetchApi(`/admin/products/${productId}`);
    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to get product:", error);
    return { success: false, error: error.message || "Failed to get product" };
  }
}

export async function getProductFormDataAction(tenantId?: string) {
  try {
    const response = await fetchApi(`/admin/products/form-data`);
    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to get product form data:", error);
    return { success: false, error: error.message || "Failed to get product form data" };
  }
}

export async function createProductAction(data: any) {
  try {
    const response = await fetchApi(`/admin/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    revalidatePath("/catalog/products");
    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to create product:", error);
    return { success: false, error: error.message || "Failed to create product" };
  }
}

export async function updateProductAction(productId: string, data: any) {
  try {
    const response = await fetchApi(`/admin/products/${productId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    revalidatePath("/catalog/products");
    revalidatePath(`/catalog/products/${productId}`);
    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to update product:", error);
    return { success: false, error: error.message || "Failed to update product" };
  }
}

export async function deleteProductAction(productId: string) {
  try {
    const response = await fetchApi(`/admin/products/${productId}`, {
      method: 'DELETE',
    });
    revalidatePath("/catalog/products");
    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to delete product:", error);
    return { success: false, error: error.message || "Failed to delete product" };
  }
}

export async function getProductPreDeleteMetadata(productId: string) {
  try {
    const response = await fetchApi(`/admin/products/${productId}/deletion-impact`);
    return { success: true, metadata: response.data };
  } catch (error: any) {
    console.error("Failed to get deletion impact:", error);
    return { success: false, error: error.message || "Failed to get deletion impact" };
  }
}

export async function restoreProductAction(productId: string) {
  try {
    const response = await fetchApi(`/admin/products/${productId}/restore`, {
      method: 'POST',
    });
    revalidatePath("/catalog/products");
    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to restore product:", error);
    return { success: false, error: error.message || "Failed to restore product" };
  }
}
