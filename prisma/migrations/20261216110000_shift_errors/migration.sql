-- CreateTable
CREATE TABLE "ShiftError" (
    "id" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftErrorImage" (
    "id" TEXT NOT NULL,
    "errorId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "filename" TEXT,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShiftErrorImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShiftError_shiftId_startedAt_idx" ON "ShiftError"("shiftId", "startedAt");

-- CreateIndex
CREATE INDEX "ShiftErrorImage_errorId_idx" ON "ShiftErrorImage"("errorId");

-- AddForeignKey
ALTER TABLE "ShiftError" ADD CONSTRAINT "ShiftError_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftErrorImage" ADD CONSTRAINT "ShiftErrorImage_errorId_fkey" FOREIGN KEY ("errorId") REFERENCES "ShiftError"("id") ON DELETE CASCADE ON UPDATE CASCADE;
