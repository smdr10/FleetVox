-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('LOA', 'LLD', 'CREDIT_CLASSIQUE', 'CREDIT_BAIL', 'VENTE');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('DRAFT', 'PENDING_SIGNATURE', 'SIGNED', 'CANCELLED');

-- CreateTable
CREATE TABLE "contract_templates" (
    "id" TEXT NOT NULL,
    "type" "ContractType" NOT NULL,
    "clauses" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contract_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "contractNumber" TEXT NOT NULL,
    "type" "ContractType" NOT NULL,
    "status" "ContractStatus" NOT NULL DEFAULT 'DRAFT',
    "vehicleId" TEXT NOT NULL,
    "partyAName" TEXT NOT NULL,
    "partyAAddress" TEXT NOT NULL,
    "partyASiret" TEXT NOT NULL,
    "partyBName" TEXT NOT NULL,
    "partyBAddress" TEXT NOT NULL,
    "partyBSiret" TEXT,
    "partyBEmail" TEXT NOT NULL,
    "partyBPhone" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "amount" DOUBLE PRECISION NOT NULL,
    "deposit" DOUBLE PRECISION,
    "mileageLimit" INTEGER,
    "clauses" JSONB NOT NULL,
    "partyASignedAt" TIMESTAMP(3),
    "partyASignatureData" TEXT,
    "partyBSignedAt" TIMESTAMP(3),
    "partyBSignatureToken" TEXT,
    "partyBSignatureData" TEXT,
    "partyBTokenExpiry" TIMESTAMP(3),
    "pdfUrl" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contract_templates_type_key" ON "contract_templates"("type");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_contractNumber_key" ON "contracts"("contractNumber");

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
