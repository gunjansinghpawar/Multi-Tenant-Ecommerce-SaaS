import { Job } from "bullmq";
import { QueueService } from "@commercex/queue";
import { prisma } from "@commercex/database";
import Papa from "papaparse";
import { SupabaseStorageProvider } from "@commercex/storage";

const storage = new SupabaseStorageProvider();

export async function initProductExportWorker() {
  QueueService.registerWorker('product-exports', async (job: Job) => {
    const { filters, tenantId, recordId } = job.data;

    console.log(`[ProductExportWorker] Processing export job ${recordId} (Tenant: ${tenantId})`);

    try {
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { status: 'PROCESSING' }
      });

      // Query database based on filters
      const where: any = { tenantId };
      if (!filters?.includeDeleted) where.isDeleted = false;
      if (filters?.status) where.status = filters.status;
      if (filters?.productType) where.productType = filters.productType;
      // We could add more filters based on search/category

      const totalRecords = await prisma.product.count({ where });

      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { totalRecords }
      });

      // Stream / Batch fetch
      const batchSize = 100;
      let processedCount = 0;
      const exportData: any[] = [];

      while (processedCount < totalRecords) {
        const products = await prisma.product.findMany({
          where,
          include: { category: true, brand: true, variants: { take: 1 } },
          skip: processedCount,
          take: batchSize,
        });

        for (const product of products) {
          exportData.push({
            id: product.id,
            name: product.name,
            slug: product.slug,
            sku: product.variants[0]?.sku || '',
            price: product.price?.toString() || '0',
            status: product.status,
            productType: product.productType,
            productKind: product.productKind,
            category: product.category?.name || '',
            brand: product.brand?.name || '',
            createdAt: product.createdAt.toISOString(),
            isDeleted: product.isDeleted
          });
        }

        processedCount += products.length;
        
        // Progress Update
        const progress = Math.round((processedCount / totalRecords) * 100);
        await prisma.backgroundJob.update({
          where: { id: recordId },
          data: { progress, successCount: processedCount }
        });
        await job.updateProgress(progress);
      }

      let resultUrl: string | null = null;

      // Generate CSV
      if (exportData.length > 0) {
        const csv = Papa.unparse(exportData);
        const filename = `export-${tenantId}-${Date.now()}.csv`;
        try {
          resultUrl = await storage.uploadFile(Buffer.from(csv, 'utf-8'), filename, 'text/csv', `exports/${tenantId}`);
        } catch (uploadErr) {
          console.error("Failed to upload export CSV:", uploadErr);
        }
      }

      // Mark complete
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { 
          status: 'COMPLETED',
          progress: 100,
          resultUrl
        }
      });

      return { success: true, successCount: processedCount, resultUrl };
    } catch (error: any) {
      console.error(`[ProductExportWorker] Fatal Error:`, error);
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { status: 'FAILED', errorCount: 1 } // Simplified error count for export
      });
      throw error;
    }
  }, 1);
}
