-- Phase 4 : Module Subscriptions
-- Enums séparés des tables (PostgreSQL exige COMMIT entre CREATE TYPE et usage)

CREATE TYPE "SubscriptionPlan" AS ENUM ('STARTER', 'PRO', 'ENTERPRISE');
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'SUSPENDED', 'CANCELLED');
