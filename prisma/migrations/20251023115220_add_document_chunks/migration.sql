/*
  Warnings:

  - You are about to drop the column `embeddedContent` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `embedding` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `embeddingSkipped` on the `Document` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "public"."Document_embeddingSkipped_idx";

-- AlterTable
ALTER TABLE "Document" DROP COLUMN "embeddedContent",
DROP COLUMN "embedding",
DROP COLUMN "embeddingSkipped",
ADD COLUMN     "needsChunking" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "DocumentChunk" (
    "id" SERIAL NOT NULL,
    "documentId" INTEGER NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" vector(768),
    "embeddingSkipped" BOOLEAN NOT NULL DEFAULT false,
    "tokenCount" INTEGER,
    "charLength" INTEGER,
    "embeddedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentChunk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentChunk_documentId_idx" ON "DocumentChunk"("documentId");

-- CreateIndex
CREATE INDEX "DocumentChunk_embeddingSkipped_idx" ON "DocumentChunk"("embeddingSkipped");

-- CreateIndex
CREATE INDEX "DocumentChunk_embeddedAt_idx" ON "DocumentChunk"("embeddedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentChunk_documentId_chunkIndex_key" ON "DocumentChunk"("documentId", "chunkIndex");

-- CreateIndex
CREATE INDEX "Document_needsChunking_idx" ON "Document"("needsChunking");

-- AddForeignKey
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;
