"use server";

import { fetchApi } from "../lib/api-client";

export async function enqueueProductImportAction(csvData: string) {
  try {
    if (!csvData || csvData.trim().length === 0) {
      return { success: false, error: "No CSV data provided" };
    }

    const response = await fetchApi(`/admin/products/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvData }),
    });

    return { success: true, data: response.data };
  } catch (error: any) {
    console.error("Failed to enqueue import:", error);
    return { success: false, error: error.message || "Failed to enqueue import" };
  }
}
