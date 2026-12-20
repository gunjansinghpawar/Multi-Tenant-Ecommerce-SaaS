"use server";

import { fetchApi } from "../lib/api-client";
import { revalidatePath } from "next/cache";

export async function getCategoriesAction() {
  try {
    const response = await fetchApi(`/admin/categories`);
    return { success: true, data: response.data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createCategoryAction(data: any) {
  try {
    const response = await fetchApi(`/admin/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    revalidatePath("/catalog/categories");
    return { success: true, data: response.data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateCategoryAction(id: string, data: any) {
  try {
    const response = await fetchApi(`/admin/categories/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    revalidatePath("/catalog/categories");
    revalidatePath(`/catalog/categories/${id}`);
    return { success: true, data: response.data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteCategoryAction(id: string) {
  try {
    const response = await fetchApi(`/admin/categories/${id}`, {
      method: 'DELETE',
    });
    revalidatePath("/catalog/categories");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
