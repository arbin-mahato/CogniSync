/*
  Warnings:

  - You are about to alter the column `embedding` on the `DocumentChunk` table. The data in that column could be lost. The data in that column will be cast from `vector(768)` to `Unsupported("vector(768)")`.

*/
-- AlterTable
ALTER TABLE "DocumentChunk" ALTER COLUMN "embedding" SET DATA TYPE vector(768);

-- AlterTable
ALTER TABLE "Eval" ADD COLUMN     "evalMode" TEXT NOT NULL DEFAULT 'vector-search';

-- CreateIndex
CREATE INDEX "Eval_evalMode_idx" ON "Eval"("evalMode");
