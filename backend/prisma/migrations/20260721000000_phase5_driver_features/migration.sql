-- Phase 5 : Points permis sync, Maintenance acknowledgement, Agenda conducteur

-- 1. Maintenance: add driverId + acknowledgement fields
ALTER TABLE "maintenances"
  ADD COLUMN IF NOT EXISTS "driverId"       TEXT,
  ADD COLUMN IF NOT EXISTS "acknowledgedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "acknowledgedBy" TEXT;

ALTER TABLE "maintenances"
  ADD CONSTRAINT "maintenances_driverId_fkey"
  FOREIGN KEY ("driverId") REFERENCES "drivers"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. DriverEvent table
CREATE TABLE IF NOT EXISTS "driver_events" (
  "id"          TEXT NOT NULL,
  "driverId"    TEXT NOT NULL,
  "companyId"   TEXT NOT NULL,
  "title"       TEXT NOT NULL,
  "description" TEXT,
  "startAt"     TIMESTAMP(3) NOT NULL,
  "endAt"       TIMESTAMP(3),
  "location"    TEXT,
  "createdBy"   TEXT NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "driver_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "driver_events_driverId_fkey"
    FOREIGN KEY ("driverId") REFERENCES "drivers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "driver_events_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
