-- Phase 1 : Restructuration authentification
-- User : status, tokens verification/invitation, hiérarchie managedById, password nullable
-- Company : ownerId (propriétaire FLEET_MANAGER)

-- ── 1. Nouveau enum UserStatus ─────────────────────────────────────────────────
CREATE TYPE "UserStatus" AS ENUM (
  'PENDING_VERIFICATION',
  'PENDING_INVITATION',
  'ACTIVE',
  'SUSPENDED'
);

-- ── 2. Nouvelles colonnes sur users ────────────────────────────────────────────
ALTER TABLE "users"
  ADD COLUMN "status"               "UserStatus"  NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "managedById"          TEXT,
  ADD COLUMN "emailVerifiedAt"      TIMESTAMP(3),
  ADD COLUMN "verificationToken"    TEXT,
  ADD COLUMN "verificationExpiry"   TIMESTAMP(3),
  ADD COLUMN "invitationToken"      TEXT,
  ADD COLUMN "invitationExpiry"     TIMESTAMP(3),
  ADD COLUMN "invitedAt"            TIMESTAMP(3),
  ADD COLUMN "invitationAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "lastLoginAt"          TIMESTAMP(3);

-- ── 3. password et companyId passent à nullable ─────────────────────────────────
ALTER TABLE "users" ALTER COLUMN "password"  DROP NOT NULL;
ALTER TABLE "users" ALTER COLUMN "companyId" DROP NOT NULL;

-- ── 4. Unicité des tokens (NULL non concerné par la contrainte UNIQUE en PG) ───
ALTER TABLE "users"
  ADD CONSTRAINT "users_verificationToken_key" UNIQUE ("verificationToken"),
  ADD CONSTRAINT "users_invitationToken_key"   UNIQUE ("invitationToken");

-- ── 5. Self-relation hiérarchique managedById ──────────────────────────────────
ALTER TABLE "users"
  ADD CONSTRAINT "users_managedById_fkey"
  FOREIGN KEY ("managedById") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- ── 6. emailVerifiedAt pour les Fleet Managers déjà actifs en démo ─────────────
UPDATE "users"
SET "emailVerifiedAt" = NOW()
WHERE role = 'FLEET_MANAGER';

-- ── 7. ownerId sur companies ───────────────────────────────────────────────────
ALTER TABLE "companies" ADD COLUMN "ownerId" TEXT;

ALTER TABLE "companies"
  ADD CONSTRAINT "companies_ownerId_key"  UNIQUE ("ownerId"),
  ADD CONSTRAINT "companies_ownerId_fkey" FOREIGN KEY ("ownerId")
    REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── 8. Initialiser ownerId pour les companies existantes ──────────────────────
UPDATE "companies" c
SET "ownerId" = (
  SELECT u.id FROM "users" u
  WHERE u."companyId" = c.id
    AND u.role = 'FLEET_MANAGER'
  ORDER BY u."createdAt" ASC
  LIMIT 1
);
