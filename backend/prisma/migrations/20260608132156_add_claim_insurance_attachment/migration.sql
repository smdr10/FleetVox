-- AlterTable
ALTER TABLE "claims" ADD COLUMN     "attachmentUrl" TEXT,
ADD COLUMN     "insuranceContractNumber" TEXT,
ADD COLUMN     "insuranceEndDate" TIMESTAMP(3),
ADD COLUMN     "insuranceStartDate" TIMESTAMP(3);
