-- Supporting indexes for the most common dashboard and document listing reads.
CREATE INDEX "AttendanceRecord_date_employeeId_idx"
  ON "AttendanceRecord"("date", "employeeId");

CREATE INDEX "Document_isActive_updatedAt_idx"
  ON "Document"("isActive", "updatedAt");

CREATE INDEX "AuditLog_createdAt_idx"
  ON "AuditLog"("createdAt");
