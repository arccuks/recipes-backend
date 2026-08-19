-- AddColumn: staging column for the converted value, so existing rows survive the type change.
ALTER TABLE `LoginAttempts` ADD COLUMN `attemptTimeConverted` DATETIME(3) NULL AFTER `attemptTime`;

-- CopyData: attemptTime held Date.now() epoch milliseconds. Convert by arithmetic from the epoch
-- literal rather than FROM_UNIXTIME(), which would shift every value by the server's time zone
-- offset; Prisma reads and writes DATETIME as UTC.
UPDATE `LoginAttempts`
SET `attemptTimeConverted` = TIMESTAMPADD(MICROSECOND, `attemptTime` * 1000, TIMESTAMP'1970-01-01 00:00:00')
WHERE `attemptTime` IS NOT NULL;

-- CopyData: the old column was nullable and the new one is not, so rows that never recorded a time
-- are stamped at migration time.
UPDATE `LoginAttempts`
SET `attemptTimeConverted` = UTC_TIMESTAMP(3)
WHERE `attemptTimeConverted` IS NULL;

-- AlterTable
ALTER TABLE `LoginAttempts` DROP COLUMN `attemptTime`;

ALTER TABLE `LoginAttempts`
CHANGE COLUMN `attemptTimeConverted` `attemptTime` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `username`;
