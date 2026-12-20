"use server";

import { fetchApi } from "../lib/api-client";

export type BulkActionType = 'ACTIVATE' | 'DEACTIVATE' | 'ARCHIVE' | 'RESTORE' | 'DELETE';

export async function enqueueProductBulkAction(action: BulkActionType, productIds: string[]) {
  try {
    if (!productIds || productIds.length === 0) {
      return { success: false, error: "No products selected" };
    }

    const response = await fetchApi(`/admin/products/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, productIds }),
    });

    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to enqueue bulk action:", error);
    return { success: false, error: error.message || "Failed to enqueue bulk action" };
  }
}
