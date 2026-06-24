-- Create enum type for queue ticket status (idempotent).
-- USING cast converts existing VARCHAR values in-place — no data loss.
DO $$ BEGIN
  CREATE TYPE "queue_ticket_status" AS ENUM (
    'waiting', 'called', 'seated', 'ordered',
    'completed', 'expired', 'cancelled', 'no_show'
  );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Drop default before changing column type (PostgreSQL requirement),
-- then restore it with the correct enum cast.
ALTER TABLE "queue_tickets" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "queue_tickets"
  ALTER COLUMN "status" TYPE "queue_ticket_status"
    USING "status"::"queue_ticket_status";
ALTER TABLE "queue_tickets"
  ALTER COLUMN "status" SET DEFAULT 'waiting'::"queue_ticket_status";

-- Compound index for queries that filter by both queueDate and status.
CREATE INDEX IF NOT EXISTS "idx_queue_tickets_date_status"
  ON "queue_tickets"("queue_date", "status");
