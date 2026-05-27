-- Migration: add channel, version, qualityScore, isDemoLead to EmailDraft
-- Run locally: npx prisma migrate dev --name add_draft_channel_version
-- Or apply manually to SQLite:

ALTER TABLE "EmailDraft" ADD COLUMN "channel" TEXT NOT NULL DEFAULT 'email';
ALTER TABLE "EmailDraft" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "EmailDraft" ADD COLUMN "qualityScore" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EmailDraft" ADD COLUMN "isDemoLead" BOOLEAN NOT NULL DEFAULT 0;
