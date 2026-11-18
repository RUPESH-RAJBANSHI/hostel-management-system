
CREATE UNIQUE INDEX "Allocation_one_active_per_student"
ON "Allocation" ("studentId")
WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "Allocation_one_active_per_bed"
ON "Allocation" ("bedId")
WHERE "status" = 'ACTIVE';
