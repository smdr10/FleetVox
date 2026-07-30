-- Phase : Documents conducteurs (pièce d'identité + permis de conduire)
ALTER TABLE "drivers"
  ADD COLUMN IF NOT EXISTS "identityDocUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "licenseDocUrl"  TEXT;
