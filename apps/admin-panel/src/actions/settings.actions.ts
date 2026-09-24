"use server";

import { fetchApi } from "../lib/api-client";
import { revalidatePath } from "next/cache";
import { TenantSettingsDTO } from "@commercex/services";

export async function getTenantSettingsAction() {
  try {
    const response = await fetchApi(`/admin/settings`);
    return response.data;
  } catch (error: any) {
    console.error("Failed to fetch settings:", error);
    return null;
  }
}

export async function updateTenantSettingsAction(data: Partial<TenantSettingsDTO>) {
  try {
    const response = await fetchApi(`/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    
    revalidatePath("/settings");
    revalidatePath("/settings/branding");
    
    return response.data;
  } catch (error: any) {
    console.error("Failed to update settings:", error);
    throw error;
  }
}
