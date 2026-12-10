-- Engineering Analysis Migration - Phase 3B.2
-- Transactional execution - all statements commit together or rollback together

BEGIN IMMEDIATE;

-- CreateTable
CREATE TABLE "EngineeringAnalysisRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sksWorkspaceId" TEXT NOT NULL,
    "initiatedById" TEXT NOT NULL,
    "pageNumber" INTEGER NOT NULL,
    "extractionMode" TEXT NOT NULL,
    "extractionInput" TEXT NOT NULL,
    "aiOutput" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EngineeringAnalysisRun_sksWorkspaceId_fkey" FOREIGN KEY ("sksWorkspaceId") REFERENCES "SksWorkspace" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EngineeringAnalysisRun_initiatedById_fkey" FOREIGN KEY ("initiatedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EngineeringAnalysisCandidate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "analysisRunId" TEXT NOT NULL,
    "candidateIndex" INTEGER NOT NULL,
    "originalDimensionText" TEXT NOT NULL,
    "normalizedParameterName" TEXT NOT NULL,
    "value" REAL,
    "unit" TEXT,
    "pageNumber" INTEGER NOT NULL,
    "viewReference" TEXT,
    "viewReferenceSource" TEXT,
    "location" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "confidence" REAL NOT NULL,
    "explanation" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EngineeringAnalysisCandidate_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "EngineeringAnalysisRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EngineeringAnalysisReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "candidateId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "decision" TEXT NOT NULL,
    "correction" TEXT,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EngineeringAnalysisReview_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "EngineeringAnalysisCandidate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EngineeringAnalysisReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "EngineeringAnalysisRun_sksWorkspaceId_createdAt_idx" ON "EngineeringAnalysisRun"("sksWorkspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "EngineeringAnalysisRun_initiatedById_idx" ON "EngineeringAnalysisRun"("initiatedById");

-- CreateIndex
CREATE UNIQUE INDEX "EngineeringAnalysisCandidate_analysisRunId_candidateIndex_key" ON "EngineeringAnalysisCandidate"("analysisRunId", "candidateIndex");

-- CreateIndex
CREATE INDEX "EngineeringAnalysisReview_reviewerId_createdAt_idx" ON "EngineeringAnalysisReview"("reviewerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EngineeringAnalysisReview_candidateId_sequence_key" ON "EngineeringAnalysisReview"("candidateId", "sequence");

COMMIT;
