-- Phase 8: Follow-up Sequence System
-- OutreachFollowUp, LeadReply, LeadContactState

CREATE TABLE "OutreachFollowUp" (
  "id"             TEXT NOT NULL PRIMARY KEY,
  "leadId"         TEXT NOT NULL,
  "draftId"        TEXT,
  "sequenceNumber" INTEGER NOT NULL,
  "subject"        TEXT,
  "body"           TEXT,
  "bodyText"       TEXT,
  "status"         TEXT NOT NULL DEFAULT 'scheduled',
  "scheduledFor"   DATETIME NOT NULL,
  "sentAt"         DATETIME,
  "repliedAt"      DATETIME,
  "approvedAt"     DATETIME,
  "skippedReason"  TEXT,
  "channel"        TEXT NOT NULL DEFAULT 'email',
  "isDemoLead"     BOOLEAN NOT NULL DEFAULT 0,
  "qualityScore"   INTEGER NOT NULL DEFAULT 0,
  "createdAt"      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutreachFollowUp_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "OutreachFollowUp_leadId_idx"      ON "OutreachFollowUp"("leadId");
CREATE INDEX "OutreachFollowUp_status_idx"       ON "OutreachFollowUp"("status");
CREATE INDEX "OutreachFollowUp_scheduledFor_idx" ON "OutreachFollowUp"("scheduledFor");

CREATE TABLE "LeadReply" (
  "id"         TEXT NOT NULL PRIMARY KEY,
  "leadId"     TEXT NOT NULL,
  "draftId"    TEXT,
  "followUpId" TEXT,
  "replyType"  TEXT NOT NULL,
  "replyText"  TEXT,
  "notes"      TEXT,
  "source"     TEXT NOT NULL DEFAULT 'manual',
  "createdAt"  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeadReply_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "LeadReply_leadId_idx"    ON "LeadReply"("leadId");
CREATE INDEX "LeadReply_replyType_idx" ON "LeadReply"("replyType");
CREATE INDEX "LeadReply_createdAt_idx" ON "LeadReply"("createdAt");

CREATE TABLE "LeadContactState" (
  "id"              TEXT NOT NULL PRIMARY KEY,
  "leadId"          TEXT NOT NULL UNIQUE,
  "currentStatus"   TEXT NOT NULL DEFAULT 'new',
  "lastContactedAt" DATETIME,
  "nextFollowUpAt"  DATETIME,
  "followUpCount"   INTEGER NOT NULL DEFAULT 0,
  "maxFollowUps"    INTEGER NOT NULL DEFAULT 3,
  "doNotContact"    BOOLEAN NOT NULL DEFAULT 0,
  "stopReason"      TEXT,
  "createdAt"       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeadContactState_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "LeadContactState_currentStatus_idx"  ON "LeadContactState"("currentStatus");
CREATE INDEX "LeadContactState_nextFollowUpAt_idx" ON "LeadContactState"("nextFollowUpAt");
CREATE INDEX "LeadContactState_doNotContact_idx"   ON "LeadContactState"("doNotContact");
