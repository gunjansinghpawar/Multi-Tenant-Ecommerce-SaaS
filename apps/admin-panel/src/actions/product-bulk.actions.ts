"use server";

import { createServerSupabaseClient } from "@commercex/auth";
import { cookies } from "next/headers";
import { prisma } from "@commercex/database";
import { QueueService } from "@commercex/queue";

export type BulkActionType = 'ACTIVATE' | 'DEACTIVATE' | 'ARCHIVE' | 'RESTORE' | 'DELETE';

export async function enqueueProductBulkAction(action: BulkActionType, productIds: string[]) {
  try {
    const cookieStore = await cookies();
    const client = createServerSupabaseClient(cookieStore);
    const { data: { user } } = await client.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated" };

    const dbUser = await prisma.user.findUnique({
      where: { email: user.email },
      include: { memberships: true }
    });

    if (!dbUser || dbUser.memberships.length === 0) {
      return { success: false, error: "Access Denied" };
    }

    const tenantId = dbUser.memberships[0].tenantId;

    if (!productIds || productIds.length === 0) {
      return { success: false, error: "No products selected" };
    }

    // 1. Create a tracking record
    const jobRecord = await prisma.backgroundJob.create({
      data: {
        queue: "product-bulk-ops",
        payload: { action, productIds } as any,
        status: "PENDING",
        tenantId,
        jobType: "BULK",
        totalRecords: productIds.length
      }
    });

    // 2. Enqueue in BullMQ
    const jobId = await QueueService.enqueue('product-bulk-ops', `bulk-${action.toLowerCase()}`, {
      action,
      productIds,
      tenantId,
      recordId: jobRecord.id
    }, {
      jobId: jobRecord.id // Use DB record ID as BullMQ Job ID for 1:1 mapping
    });

    return { success: true, data: { jobId: jobRecord.id, status: jobRecord.status } };
  } catch (error: any) {
    console.error("Failed to enqueue bulk action:", error);
    return { success: false, error: error.message || "Failed to enqueue bulk action" };
  }
}
