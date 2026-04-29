/*
  Warnings:

  - You are about to alter the column `embedding` on the `Document` table. The data in that column could be lost. The data in that column will be cast from `vector(768)` to `Unsupported("vector(768)")`.

*/
-- AlterTable
ALTER TABLE "Document" ALTER COLUMN "embedding" SET DATA TYPE vector(768);

-- CreateTable
CREATE TABLE "Eval" (
    "id" SERIAL NOT NULL,
    "inputQuery" TEXT NOT NULL,
    "expectedOutlineDocId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Eval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Eval_expectedOutlineDocId_idx" ON "Eval"("expectedOutlineDocId");
