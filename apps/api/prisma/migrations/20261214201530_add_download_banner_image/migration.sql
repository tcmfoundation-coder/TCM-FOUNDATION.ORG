-- AlterTable
ALTER TABLE "Download" ADD COLUMN     "bannerImageId" TEXT;

-- AddForeignKey
ALTER TABLE "Download" ADD CONSTRAINT "Download_bannerImageId_fkey" FOREIGN KEY ("bannerImageId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
