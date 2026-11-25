-- AlterTable: existing rows were all password logins, so the default backfills them as `local`.
ALTER TABLE `LoginAttempts` ADD COLUMN `method` VARCHAR(20) NOT NULL DEFAULT 'local';
