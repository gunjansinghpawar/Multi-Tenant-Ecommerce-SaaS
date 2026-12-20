"use server";

import { SupabaseStorageProvider, CloudinaryStorageProvider } from "@commercex/storage";
import { getCurrentUserAction } from "./auth.actions";
import { prisma } from "@commercex/database";

export async function uploadAvatarAction(formData: FormData) {
  try {
    const file = formData.get("file") as File;
    if (!file) {
      return { success: false, error: "No file provided" };
    }

    const { data: userResp } = await getCurrentUserAction();
    if (!userResp || !userResp.id) {
      return { success: false, error: "Unauthorized" };
    }

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Supabase Storage
    const storageProvider = new SupabaseStorageProvider();
    const filename = `${userResp.id}-${Date.now()}-${file.name}`;
    const url = await storageProvider.uploadFile(buffer, filename, file.type, "avatars");

    // Update Prisma User
    await prisma.user.update({
      where: { id: userResp.id },
      data: { avatarUrl: url }
    });

    return { success: true, url };
  } catch (error: any) {
    console.error("Avatar upload failed:", error);
    return { success: false, error: error.message || "Failed to upload avatar" };
  }
}

export async function uploadProductMediaAction(formData: FormData, path: string = "products") {
  try {
    const file = formData.get("file") as File;
    if (!file) {
      return { success: false, error: "No file provided" };
    }

    const { data: userResp } = await getCurrentUserAction();
    if (!userResp || !userResp.id) {
      return { success: false, error: "Unauthorized" };
    }

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Cloudinary
    const storageProvider = new CloudinaryStorageProvider();
    const filename = `${Date.now()}-${file.name}`;
    const url = await storageProvider.uploadFile(buffer, filename, file.type, path);

    return { success: true, url };
  } catch (error: any) {
    console.error("Product media upload failed:", error);
    return { success: false, error: error.message || "Failed to upload product media" };
  }
}
