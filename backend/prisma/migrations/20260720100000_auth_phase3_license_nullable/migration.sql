-- Phase 3: licenseNumber nullable pour permettre l'invitation conducteur sans permis immédiat
ALTER TABLE "drivers" ALTER COLUMN "licenseNumber" DROP NOT NULL;
