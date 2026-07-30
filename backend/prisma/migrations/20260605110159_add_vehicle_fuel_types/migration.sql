-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "FuelType" ADD VALUE 'HYBRID_PETROL';
ALTER TYPE "FuelType" ADD VALUE 'HYBRID_DIESEL';
ALTER TYPE "FuelType" ADD VALUE 'ETHANOL';
ALTER TYPE "FuelType" ADD VALUE 'GPL';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "VehicleType" ADD VALUE 'MINIBUS';
ALTER TYPE "VehicleType" ADD VALUE 'CAR';
