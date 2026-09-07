"use server";

import { createServerSupabaseClient } from "@commercex/auth";
import { cookies } from "next/headers";
import { prisma } from "@commercex/database";
import { QueueService } from "@commercex/queue";

export async function enqueueProductImportAction(csvData: string) {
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

    if (!csvData || csvData.trim().length === 0) {
      return { success: false, error: "No CSV data provided" };
    }

    // 1. Create a tracking record
    const jobRecord = await prisma.backgroundJob.create({
      data: {
        queue: "product-imports",
        payload: { size: csvData.length } as any, // Don't store full CSV in Prisma payload to avoid bloating DB
        status: "PENDING",
        tenantId,
        jobType: "IMPORT",
      }
    });

    // 2. Enqueue in BullMQ (Redis can handle a few MBs easily)
    const jobId = await QueueService.enqueue('product-imports', `import-${jobRecord.id}`, {
      csvData,
      tenantId,
      recordId: jobRecord.id,
      userId: dbUser.id
    }, {
      jobId: jobRecord.id
    });

    return { success: true, data: { jobId: jobRecord.id, status: jobRecord.status } };
  } catch (error: any) {
    console.error("Failed to enqueue import:", error);
    return { success: false, error: error.message || "Failed to enqueue import" };
  }
}
