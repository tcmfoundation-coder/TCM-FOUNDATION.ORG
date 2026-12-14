-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "checksum" TEXT;

-- CreateIndex
CREATE INDEX "Media_checksum_idx" ON "Media"("checksum");
