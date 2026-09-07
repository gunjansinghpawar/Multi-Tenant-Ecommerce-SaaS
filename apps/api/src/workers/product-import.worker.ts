import { Job } from "bullmq";
import { QueueService } from "@commercex/queue";
import { prisma } from "@commercex/database";
import Papa from "papaparse";
import { SupabaseStorageProvider } from "@commercex/storage";

const storage = new SupabaseStorageProvider();

export async function initProductImportWorker() {
  QueueService.registerWorker('product-imports', async (job: Job) => {
    const { csvData, tenantId, recordId } = job.data;

    console.log(`[ProductImportWorker] Processing import job ${recordId} (Tenant: ${tenantId})`);

    try {
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { status: 'PROCESSING' }
      });

      // Parse CSV
      const parsed = Papa.parse(csvData, {
        header: true,
        skipEmptyLines: true,
      });

      const rows = parsed.data as any[];
      const totalRecords = rows.length;
      let successCount = 0;
      let errorCount = 0;
      const failedRows: any[] = [];

      // Update total records
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { totalRecords }
      });

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        
        try {
          if (!row.name || !row.slug) {
            throw new Error("Missing required fields: name, slug");
          }

          // Format basic price
          const price = row.price ? parseFloat(row.price) : 0;

          // Upsert product (for simplicity in import, assuming name/slug are unique)
          const product = await prisma.product.upsert({
            where: {
              tenantId_slug: { tenantId, slug: row.slug }
            },
            update: {
              name: row.name,
              price: isNaN(price) ? 0 : price,
              status: row.status || 'DRAFT',
              productType: row.productType || 'PHYSICAL',
              productKind: row.productKind || 'SIMPLE'
            },
            create: {
              tenantId,
              name: row.name,
              slug: row.slug,
              price: isNaN(price) ? 0 : price,
              status: row.status || 'DRAFT',
              productType: row.productType || 'PHYSICAL',
              productKind: row.productKind || 'SIMPLE',
              visibility: 'VISIBLE',
              variants: {
                create: {
                  name: row.name,
                  sku: row.sku || `${row.slug}-var1`,
                  price: isNaN(price) ? 0 : price
                }
              }
            }
          });

          successCount++;
        } catch (err: any) {
          errorCount++;
          failedRows.push({
            ...row,
            _error: err.message
          });
        }

        // Progress Update
        if ((i + 1) % 10 === 0 || i === rows.length - 1) {
          const progress = Math.round(((i + 1) / totalRecords) * 100);
          await prisma.backgroundJob.update({
            where: { id: recordId },
            data: { progress, successCount, errorCount }
          });
          await job.updateProgress(progress);
        }
      }

      let resultUrl: string | null = null;

      // Generate error CSV if needed
      if (failedRows.length > 0) {
        const errorCsv = Papa.unparse(failedRows);
        const filename = `import-errors-${recordId}.csv`;
        try {
          resultUrl = await storage.uploadFile(Buffer.from(errorCsv, 'utf-8'), filename, 'text/csv', `imports/${tenantId}`);
        } catch (uploadErr) {
          console.error("Failed to upload error CSV:", uploadErr);
        }
      }

      // Mark complete
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { 
          status: errorCount === totalRecords ? 'FAILED' : 'COMPLETED',
          progress: 100,
          resultUrl
        }
      });

      return { success: true, successCount, errorCount, resultUrl };
    } catch (error: any) {
      console.error(`[ProductImportWorker] Fatal Error:`, error);
      await prisma.backgroundJob.update({
        where: { id: recordId },
        data: { status: 'FAILED' }
      });
      throw error;
    }
  }, 1);
}
