-- AlterTable
ALTER TABLE "Document" ADD COLUMN "parentDocumentId" TEXT;

-- CreateIndex
CREATE INDEX "Document_parentDocumentId_idx" ON "Document"("parentDocumentId");