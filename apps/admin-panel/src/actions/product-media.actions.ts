"use server";

import { createServerSupabaseClient } from "@commercex/auth";
import { cookies } from "next/headers";
import { prisma } from "@commercex/database";
import crypto from "crypto";

export async function uploadProductMediaAction(formData: FormData) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const files = formData.getAll("files") as File[];
    if (!files || files.length === 0) {
      return { success: false, error: "No files provided" };
    }

    const uploadedUrls: string[] = [];

    for (const file of files) {
      const ext = file.name.split('.').pop();
      const fileName = `${crypto.randomUUID()}.${ext}`;
      
      const { data, error } = await client.storage
        .from('commercex-assets')
        .upload(`products/${fileName}`, file);

      if (error) {
        console.error("Upload error:", error);
        return { success: false, error: "Failed to upload file" };
      }

      const { data: publicUrlData } = client.storage
        .from('commercex-assets')
        .getPublicUrl(`products/${fileName}`);

      uploadedUrls.push(publicUrlData.publicUrl);
    }

    return { success: true, data: uploadedUrls };
  } catch (error: any) {
    console.error("Media upload error:", error);
    return { success: false, error: error.message || "Upload failed" };
  }
}
