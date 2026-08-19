-- AlterTable: client-generated device identity, nullable so existing rows and
-- clients that do not send one keep working (they always insert a new session).
ALTER TABLE `UserRefreshTokens` ADD COLUMN `deviceId` VARCHAR(64) NULL AFTER `refreshTokenHash`;

-- CreateIndex
CREATE INDEX `IX_UserRefreshTokens_UserDevice` ON `UserRefreshTokens`(`userId`, `deviceId`);
