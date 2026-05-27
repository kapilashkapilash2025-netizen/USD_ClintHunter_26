-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LeadContactState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "currentStatus" TEXT NOT NULL DEFAULT 'new',
    "lastContactedAt" DATETIME,
    "nextFollowUpAt" DATETIME,
    "followUpCount" INTEGER NOT NULL DEFAULT 0,
    "maxFollowUps" INTEGER NOT NULL DEFAULT 3,
    "doNotContact" BOOLEAN NOT NULL DEFAULT false,
    "stopReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeadContactState_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_LeadContactState" ("createdAt", "currentStatus", "doNotContact", "followUpCount", "id", "lastContactedAt", "leadId", "maxFollowUps", "nextFollowUpAt", "stopReason", "updatedAt") SELECT "createdAt", "currentStatus", "doNotContact", "followUpCount", "id", "lastContactedAt", "leadId", "maxFollowUps", "nextFollowUpAt", "stopReason", "updatedAt" FROM "LeadContactState";
DROP TABLE "LeadContactState";
ALTER TABLE "new_LeadContactState" RENAME TO "LeadContactState";
CREATE UNIQUE INDEX "LeadContactState_leadId_key" ON "LeadContactState"("leadId");
CREATE INDEX "LeadContactState_currentStatus_idx" ON "LeadContactState"("currentStatus");
CREATE INDEX "LeadContactState_nextFollowUpAt_idx" ON "LeadContactState"("nextFollowUpAt");
CREATE INDEX "LeadContactState_doNotContact_idx" ON "LeadContactState"("doNotContact");
CREATE TABLE "new_OutreachFollowUp" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "draftId" TEXT,
    "sequenceNumber" INTEGER NOT NULL,
    "subject" TEXT,
    "body" TEXT,
    "bodyText" TEXT,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "scheduledFor" DATETIME NOT NULL,
    "sentAt" DATETIME,
    "repliedAt" DATETIME,
    "approvedAt" DATETIME,
    "skippedReason" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'email',
    "isDemoLead" BOOLEAN NOT NULL DEFAULT false,
    "qualityScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OutreachFollowUp_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_OutreachFollowUp" ("approvedAt", "body", "bodyText", "channel", "createdAt", "draftId", "id", "isDemoLead", "leadId", "qualityScore", "repliedAt", "scheduledFor", "sentAt", "sequenceNumber", "skippedReason", "status", "subject", "updatedAt") SELECT "approvedAt", "body", "bodyText", "channel", "createdAt", "draftId", "id", "isDemoLead", "leadId", "qualityScore", "repliedAt", "scheduledFor", "sentAt", "sequenceNumber", "skippedReason", "status", "subject", "updatedAt" FROM "OutreachFollowUp";
DROP TABLE "OutreachFollowUp";
ALTER TABLE "new_OutreachFollowUp" RENAME TO "OutreachFollowUp";
CREATE INDEX "OutreachFollowUp_leadId_idx" ON "OutreachFollowUp"("leadId");
CREATE INDEX "OutreachFollowUp_status_idx" ON "OutreachFollowUp"("status");
CREATE INDEX "OutreachFollowUp_scheduledFor_idx" ON "OutreachFollowUp"("scheduledFor");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
