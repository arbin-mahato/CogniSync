/*
  Warnings:

  - You are about to alter the column `embedding` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `vector(768)` to `Unsupported("vector(768)")`.

*/
-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "embeddedContent" TEXT,
ALTER COLUMN "embedding" SET DATA TYPE vector(768);
