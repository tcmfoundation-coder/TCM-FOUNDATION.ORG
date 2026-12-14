-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PUBLIC', 'SIGNED');

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "filename" TEXT,
ADD COLUMN     "sizeBytes" INTEGER,
ADD COLUMN     "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarMediaId" TEXT;

-- CreateIndex
CREATE INDEX "Media_visibility_idx" ON "Media"("visibility");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_avatarMediaId_fkey" FOREIGN KEY ("avatarMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
