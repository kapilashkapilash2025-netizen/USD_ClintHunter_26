-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessName" TEXT NOT NULL,
    "contactPerson" TEXT,
    "category" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "city" TEXT,
    "websiteUrl" TEXT,
    "instagramUrl" TEXT,
    "facebookUrl" TEXT,
    "linkedinUrl" TEXT,
    "redditUrl" TEXT,
    "upworkUrl" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "source" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "hasWebsite" BOOLEAN NOT NULL DEFAULT false,
    "websiteQuality" TEXT,
    "mobileFriendly" BOOLEAN,
    "hasBookingSystem" BOOLEAN NOT NULL DEFAULT false,
    "hasOnlineOrdering" BOOLEAN NOT NULL DEFAULT false,
    "hasWhatsAppButton" BOOLEAN NOT NULL DEFAULT false,
    "hasContactForm" BOOLEAN NOT NULL DEFAULT false,
    "hasGoogleMaps" BOOLEAN NOT NULL DEFAULT false,
    "hasClearPricing" BOOLEAN NOT NULL DEFAULT false,
    "hasOldDesign" BOOLEAN NOT NULL DEFAULT false,
    "hasHttps" BOOLEAN NOT NULL DEFAULT false,
    "hasSocialLinks" BOOLEAN NOT NULL DEFAULT false,
    "hasClearCTA" BOOLEAN NOT NULL DEFAULT false,
    "loadSpeed" TEXT,
    "detectedProblems" TEXT,
    "recommendedService" TEXT,
    "estimatedBudgetMin" INTEGER,
    "estimatedBudgetMax" INTEGER,
    "pitchAngle" TEXT,
    "riskLevel" TEXT,
    "needDescription" TEXT,
    "whyTheyNeedHelp" TEXT,
    "bestPitchAngle" TEXT,
    "leadScoreExplanation" TEXT,
    "recommendedAction" TEXT,
    "leadScore" INTEGER NOT NULL DEFAULT 0,
    "usdPotentialScore" INTEGER NOT NULL DEFAULT 0,
    "urgencyScore" INTEGER NOT NULL DEFAULT 0,
    "leadClassification" TEXT,
    "messageDraftInstagram" TEXT,
    "messageDraftEmail" TEXT,
    "messageDraftWhatsApp" TEXT,
    "messageDraftLinkedIn" TEXT,
    "followUpMessage1" TEXT,
    "followUpMessage2" TEXT,
    "followUpMessage3" TEXT,
    "proposalDraft" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new_lead',
    "followUpDate" DATETIME,
    "lastContactedAt" DATETIME,
    "notes" TEXT,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "emailStatus" TEXT DEFAULT 'none',
    "lastEmailSentAt" DATETIME,
    "followUpDueAt" DATETIME,
    "replyStatus" TEXT,
    "replySummary" TEXT,
    "interestedLevel" TEXT,
    "doNotContact" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Activity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Proposal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "problemSummary" TEXT NOT NULL,
    "solution" TEXT NOT NULL,
    "deliverables" TEXT NOT NULL,
    "timeline" TEXT NOT NULL,
    "priceMin" INTEGER NOT NULL,
    "priceMax" INTEGER NOT NULL,
    "packageName" TEXT NOT NULL,
    "paymentTerms" TEXT,
    "nextSteps" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "sentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Proposal_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmailDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "bodyText" TEXT,
    "isFollowUp" BOOLEAN NOT NULL DEFAULT false,
    "followUpNumber" INTEGER,
    "sequence" INTEGER NOT NULL DEFAULT 1,
    "approvalStatus" TEXT NOT NULL DEFAULT 'pending',
    "approvedAt" DATETIME,
    "approvedBy" TEXT DEFAULT 'manual',
    "skippedReason" TEXT,
    "sentAt" DATETIME,
    "sentVia" TEXT,
    "messageId" TEXT,
    "gmailThreadId" TEXT,
    "providerResponse" TEXT,
    "checkHasEmail" BOOLEAN NOT NULL DEFAULT false,
    "checkPersonalized" BOOLEAN NOT NULL DEFAULT false,
    "checkNotDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "checkDailyLimit" BOOLEAN NOT NULL DEFAULT false,
    "checkLeadQuality" BOOLEAN NOT NULL DEFAULT false,
    "allChecksPass" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailDraft_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmailReply" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "draftId" TEXT,
    "fromEmail" TEXT,
    "fromName" TEXT,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "classification" TEXT,
    "classificationConfidence" INTEGER,
    "summary" TEXT,
    "actionTaken" TEXT,
    "actionNotes" TEXT,
    "isProcessed" BOOLEAN NOT NULL DEFAULT false,
    "gmailMessageId" TEXT,
    "gmailThreadId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailReply_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FollowUpTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "taskType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" DATETIME,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "linkedDraftId" TEXT,
    "completedAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FollowUpTask_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OutreachSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL DEFAULT 'resend',
    "apiKey" TEXT,
    "gmailRefreshToken" TEXT,
    "fromEmail" TEXT,
    "fromName" TEXT,
    "replyToEmail" TEXT,
    "emailSignature" TEXT,
    "dailySendLimit" INTEGER NOT NULL DEFAULT 20,
    "minGapMinutes" INTEGER NOT NULL DEFAULT 5,
    "sendBetween" TEXT NOT NULL DEFAULT '09:00-18:00',
    "complianceFooter" TEXT NOT NULL DEFAULT 'If this is not relevant, please reply ''not interested'' and I won''t follow up.',
    "unsubscribeText" TEXT NOT NULL DEFAULT 'Reply ''unsubscribe'' to be removed from my list.',
    "totalSentToday" INTEGER NOT NULL DEFAULT 0,
    "lastResetDate" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "DailyOutreachReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "draftsCreated" INTEGER NOT NULL DEFAULT 0,
    "draftsApproved" INTEGER NOT NULL DEFAULT 0,
    "emailsSent" INTEGER NOT NULL DEFAULT 0,
    "repliesReceived" INTEGER NOT NULL DEFAULT 0,
    "interestedReplies" INTEGER NOT NULL DEFAULT 0,
    "followUpsDue" INTEGER NOT NULL DEFAULT 0,
    "notInterested" INTEGER NOT NULL DEFAULT 0,
    "bounced" INTEGER NOT NULL DEFAULT 0,
    "potentialRevenue" INTEGER NOT NULL DEFAULT 0,
    "topOpportunities" TEXT,
    "reportMarkdown" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "DailyReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "totalLeads" INTEGER NOT NULL DEFAULT 0,
    "totalAnalyzed" INTEGER NOT NULL DEFAULT 0,
    "hotLeads" INTEGER NOT NULL DEFAULT 0,
    "goodLeads" INTEGER NOT NULL DEFAULT 0,
    "messagesReady" INTEGER NOT NULL DEFAULT 0,
    "followUpsDue" INTEGER NOT NULL DEFAULT 0,
    "repliesReceived" INTEGER NOT NULL DEFAULT 0,
    "proposalsSent" INTEGER NOT NULL DEFAULT 0,
    "clientsWon" INTEGER NOT NULL DEFAULT 0,
    "potentialRevenue" INTEGER NOT NULL DEFAULT 0,
    "actualRevenue" INTEGER NOT NULL DEFAULT 0,
    "top3Opportunities" TEXT,
    "reportMarkdown" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_country_idx" ON "Lead"("country");

-- CreateIndex
CREATE INDEX "Lead_category_idx" ON "Lead"("category");

-- CreateIndex
CREATE INDEX "Lead_leadScore_idx" ON "Lead"("leadScore");

-- CreateIndex
CREATE INDEX "Lead_leadClassification_idx" ON "Lead"("leadClassification");

-- CreateIndex
CREATE INDEX "Lead_emailStatus_idx" ON "Lead"("emailStatus");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- CreateIndex
CREATE INDEX "Activity_leadId_idx" ON "Activity"("leadId");

-- CreateIndex
CREATE INDEX "Proposal_leadId_idx" ON "Proposal"("leadId");

-- CreateIndex
CREATE INDEX "Proposal_status_idx" ON "Proposal"("status");

-- CreateIndex
CREATE INDEX "EmailDraft_leadId_idx" ON "EmailDraft"("leadId");

-- CreateIndex
CREATE INDEX "EmailDraft_approvalStatus_idx" ON "EmailDraft"("approvalStatus");

-- CreateIndex
CREATE INDEX "EmailDraft_sentAt_idx" ON "EmailDraft"("sentAt");

-- CreateIndex
CREATE INDEX "EmailReply_leadId_idx" ON "EmailReply"("leadId");

-- CreateIndex
CREATE INDEX "EmailReply_classification_idx" ON "EmailReply"("classification");

-- CreateIndex
CREATE INDEX "EmailReply_isProcessed_idx" ON "EmailReply"("isProcessed");

-- CreateIndex
CREATE INDEX "FollowUpTask_leadId_idx" ON "FollowUpTask"("leadId");

-- CreateIndex
CREATE INDEX "FollowUpTask_status_idx" ON "FollowUpTask"("status");

-- CreateIndex
CREATE INDEX "FollowUpTask_dueDate_idx" ON "FollowUpTask"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyOutreachReport_date_key" ON "DailyOutreachReport"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyReport_date_key" ON "DailyReport"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Settings_key_key" ON "Settings"("key");
