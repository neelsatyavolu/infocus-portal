-- Automatic editing: a developer's test job, never attached to the show, scheduled or announced.
ALTER TABLE "ShowEditJob" ADD COLUMN IF NOT EXISTS "isTest" BOOLEAN NOT NULL DEFAULT false;
