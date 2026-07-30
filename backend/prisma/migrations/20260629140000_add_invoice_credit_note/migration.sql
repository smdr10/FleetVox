-- Phase : Type de document (facture / avoir) + référence facture originale
ALTER TABLE "invoices"
  ADD COLUMN IF NOT EXISTS "type"              TEXT NOT NULL DEFAULT 'INVOICE',
  ADD COLUMN IF NOT EXISTS "originalInvoiceId" TEXT;
