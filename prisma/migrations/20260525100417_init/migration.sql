-- CreateTable
CREATE TABLE "OutreachReply" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outreachDraftId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "gmailMessageId" TEXT,
    "gmailThreadId" TEXT,
    "fromEmail" TEXT,
    "fromName" TEXT,
    "subject" TEXT,
    "snippet" TEXT,
    "body" TEXT,
    "classification" TEXT,
    "classifiedAt" DATETIME,
    "isProcessed" BOOLEAN NOT NULL DEFAULT false,
    "processedAt" DATETIME,
    "actionTaken" TEXT,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OutreachReply_outreachDraftId_fkey" FOREIGN KEY ("outreachDraftId") REFERENCES "EmailDraft" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OutreachReply_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "OutreachReply_outreachDraftId_idx" ON "OutreachReply"("outreachDraftId");

-- CreateIndex
CREATE INDEX "OutreachReply_leadId_idx" ON "OutreachReply"("leadId");

-- CreateIndex
CREATE INDEX "OutreachReply_classification_idx" ON "OutreachReply"("classification");

-- CreateIndex
CREATE INDEX "OutreachReply_gmailThreadId_idx" ON "OutreachReply"("gmailThreadId");

-- CreateIndex
CREATE INDEX "OutreachReply_isProcessed_idx" ON "OutreachReply"("isProcessed");
