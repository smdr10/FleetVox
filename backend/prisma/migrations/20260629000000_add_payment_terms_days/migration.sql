-- Révision Phase 4 — Ajout du délai de paiement sur Invoice
-- paymentTermsDays : nombre de jours avant échéance (saisi à la génération, utilisé à l'émission)

ALTER TABLE "invoices"
  ADD COLUMN IF NOT EXISTS "paymentTermsDays" INTEGER NOT NULL DEFAULT 30;
