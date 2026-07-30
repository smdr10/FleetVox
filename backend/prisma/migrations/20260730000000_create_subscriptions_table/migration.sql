-- Création de la table subscriptions manquante
-- La migration subscription_phase4 n'avait créé que les ENUMs

CREATE TABLE IF NOT EXISTS "subscriptions" (
  "id"              TEXT             NOT NULL,
  "companyId"       TEXT             NOT NULL,
  "plan"            "SubscriptionPlan"   NOT NULL DEFAULT 'STARTER',
  "status"          "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
  "pricePerVehicle" DOUBLE PRECISION NOT NULL,
  "vehicleLimit"    INTEGER,
  "startDate"       TIMESTAMP(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endDate"         TIMESTAMP(3),
  "trialEndsAt"     TIMESTAMP(3),
  "createdAt"       TIMESTAMP(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "subscriptions_companyId_key"
  ON "subscriptions"("companyId");

ALTER TABLE "subscriptions"
  DROP CONSTRAINT IF EXISTS "subscriptions_companyId_fkey";

ALTER TABLE "subscriptions"
  ADD CONSTRAINT "subscriptions_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "companies"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
