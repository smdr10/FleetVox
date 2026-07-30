-- Phase 1 Facturation FleetOS — reconstruction complète du module Invoice
-- Les 3 anciennes lignes (seed/test) sont supprimées pour permettre la migration

-- ─── 1. Vider l'ancienne table invoices ──────────────────────────────────────
TRUNCATE TABLE "invoices" CASCADE;

-- ─── 2. Ajouter les nouvelles valeurs à InvoiceStatus ────────────────────────
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'ISSUED';
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- ─── 3. Supprimer les anciennes colonnes ─────────────────────────────────────
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "contractId";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "periodStart";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "periodEnd";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "vehicleCount";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "pricePerVehicle";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "subtotal";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "vatRate";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "vatAmount";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "total";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "currency";
ALTER TABLE "invoices" DROP COLUMN IF EXISTS "paymentMethod";

-- ─── 4. Ajouter les nouvelles colonnes ───────────────────────────────────────
ALTER TABLE "invoices"
  ADD COLUMN "periodMonth"     INTEGER          NOT NULL DEFAULT 1,
  ADD COLUMN "periodYear"      INTEGER          NOT NULL DEFAULT 2026,
  ADD COLUMN "issueDate"       TIMESTAMP(3),
  ADD COLUMN "issuerName"      TEXT             NOT NULL DEFAULT '',
  ADD COLUMN "issuerAddress"   TEXT             NOT NULL DEFAULT '',
  ADD COLUMN "issuerSiret"     TEXT             NOT NULL DEFAULT '',
  ADD COLUMN "issuerVatNumber" TEXT             NOT NULL DEFAULT '',
  ADD COLUMN "clientName"      TEXT             NOT NULL DEFAULT '',
  ADD COLUMN "clientAddress"   TEXT             NOT NULL DEFAULT '',
  ADD COLUMN "clientSiret"     TEXT,
  ADD COLUMN "clientVatNumber" TEXT,
  ADD COLUMN "clientEmail"     TEXT,
  ADD COLUMN "totalHT"         DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "totalVAT"        DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "totalTTC"        DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "facturxPdfUrl"   TEXT,
  ADD COLUMN "facturxProfile"  TEXT,
  ADD COLUMN "createdBy"       TEXT             NOT NULL DEFAULT '';

-- Note: SET DEFAULT 'DRAFT' omis intentionnellement.
-- PostgreSQL interdit l'utilisation d'une nouvelle valeur d'enum
-- dans la même transaction que son ADD VALUE (erreur 55P04).
-- L'application gère ce défaut au niveau applicatif.

-- ─── 5. Créer la table invoice_lines ─────────────────────────────────────────
CREATE TABLE "invoice_lines" (
  "id"           TEXT             NOT NULL,
  "invoiceId"    TEXT             NOT NULL,
  "vehicleId"    TEXT,
  "description"  TEXT             NOT NULL,
  "quantity"     DOUBLE PRECISION NOT NULL DEFAULT 1,
  "unitPriceHT"  DOUBLE PRECISION NOT NULL,
  "vatRate"      DOUBLE PRECISION NOT NULL,
  "prorataDays"  INTEGER,
  "prorataRatio" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "lineHT"       DOUBLE PRECISION NOT NULL,
  "lineVAT"      DOUBLE PRECISION NOT NULL,
  "lineTTC"      DOUBLE PRECISION NOT NULL,

  CONSTRAINT "invoice_lines_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "invoice_lines"
  ADD CONSTRAINT "invoice_lines_invoiceId_fkey"
    FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "invoice_lines"
  ADD CONSTRAINT "invoice_lines_vehicleId_fkey"
    FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
