-- AlterTable: stamped on every login and token refresh; kept on the user so logout and session
-- expiry, which delete the refresh token row, do not erase it.
ALTER TABLE `Users` ADD COLUMN `lastActivityAt` DATETIME(3) NULL,
    ADD COLUMN `lastActivityDevice` VARCHAR(255) NULL;

-- Backfill from the most recently used live session per user; ties on the second-precision
-- `lastUsed` go to the newest row.
UPDATE `Users` `u`
JOIN (
    SELECT `userId`, `lastUsed`, `deviceInfo`,
           ROW_NUMBER() OVER (PARTITION BY `userId` ORDER BY `lastUsed` DESC, `id` DESC) AS `recency`
    FROM `UserRefreshTokens`
) `latest`
    ON `latest`.`userId` = `u`.`id` AND `latest`.`recency` = 1
SET `u`.`lastActivityAt` = `latest`.`lastUsed`,
    `u`.`lastActivityDevice` = `latest`.`deviceInfo`;
