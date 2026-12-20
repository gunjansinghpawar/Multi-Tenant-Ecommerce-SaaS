"use server";

import { fetchApi } from "../lib/api-client";

export async function enqueueProductExportAction(filters: any) {
  try {
    const response = await fetchApi(`/admin/products/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filters }),
    });

    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to enqueue export:", error);
    return { success: false, error: error.message || "Failed to enqueue export" };
  }
}
