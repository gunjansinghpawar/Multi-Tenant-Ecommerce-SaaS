import { Job } from "bullmq";
import { QueueService } from "@commercex/queue";
import { prisma } from "@commercex/database";
import { BulkActionType } from "apps/admin-panel/src/actions/product-bulk.actions"; // We'll just define the type inline to avoid circular deps

type ActionType = 'ACTIVATE' | 'DEACTIVATE' | 'ARCHIVE' | 'RESTORE' | 'DELETE';

export async function initProductBulkWorker() {
  QueueService.registerWorker('product-bulk-ops', async (job: Job) => {
    const { action, productIds, tenantId, recordId } = job.data as {
      action: ActionType;
      productIds: string[];
      tenantId: string;
      recordId: string;
    };

    console.log(`[ProductBulkWorker] Processing ${action} for ${productIds.length} products (Tenant: ${tenantId})`);

    try {
      // 1. Update Job Status to PROCESSING
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { status: 'PROCESSING' }
      });

      let successCount = 0;
      let errorCount = 0;

      // 2. Process in chunks or sequentially
      for (let i = 0; i < productIds.length; i++) {
        const pid = productIds[i];
        try {
          // Verify product belongs to tenant
          const product = await prisma.product.findUnique({
            where: { id: pid }
          });

          if (!product || product.tenantId !== tenantId) {
            errorCount++;
            continue;
          }

          if (action === 'ACTIVATE') {
            await prisma.product.update({ where: { id: pid }, data: { status: 'PUBLISHED' } });
          } else if (action === 'DEACTIVATE') {
            await prisma.product.update({ where: { id: pid }, data: { status: 'DRAFT' } });
          } else if (action === 'ARCHIVE') {
            await prisma.product.update({ where: { id: pid }, data: { status: 'ARCHIVED' } });
          } else if (action === 'DELETE') {
            await prisma.product.update({ where: { id: pid }, data: { isDeleted: true, deletedAt: new Date() } });
          } else if (action === 'RESTORE') {
            await prisma.product.update({ where: { id: pid }, data: { isDeleted: false, deletedAt: null } });
          }
          
          successCount++;
        } catch (err) {
          console.error(`[ProductBulkWorker] Error processing product ${pid}:`, err);
          errorCount++;
        }

        // Update progress every 10 items or at the end
        if ((i + 1) % 10 === 0 || i === productIds.length - 1) {
          await prisma.backgroundJob.update({
            where: { id: recordId },
            data: { 
              progress: Math.round(((i + 1) / productIds.length) * 100),
              successCount,
              errorCount
            }
          });
          await job.updateProgress(Math.round(((i + 1) / productIds.length) * 100));
        }
      }

      // 3. Mark complete
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { 
          status: errorCount === productIds.length ? 'FAILED' : 'COMPLETED',
          progress: 100 
        }
      });

      return { success: true, successCount, errorCount };
    } catch (error: any) {
      console.error(`[ProductBulkWorker] Fatal Error:`, error);
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { status: 'FAILED' }
      });
      throw error;
    }
  }, 1); // concurrency 1 for this worker
}
