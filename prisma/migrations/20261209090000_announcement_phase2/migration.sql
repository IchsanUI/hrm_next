-- AlterTable
ALTER TABLE `announcements` ADD COLUMN `lastReminderAt` DATETIME(3) NULL,
    ADD COLUMN `releaseVersion` VARCHAR(20) NULL,
    ADD COLUMN `scheduledAt` DATETIME(3) NULL,
    ADD COLUMN `submittedAt` DATETIME(3) NULL,
    MODIFY `status` ENUM('DRAF', 'TERJADWAL', 'TERBIT', 'DITARIK') NOT NULL DEFAULT 'DRAF';

-- CreateIndex
CREATE UNIQUE INDEX `announcements_releaseVersion_key` ON `announcements`(`releaseVersion`);


-- Isi submittedAt untuk pengumuman yang sudah terbit.
UPDATE `announcements` SET `submittedAt` = `publishedAt` WHERE `publishedAt` IS NOT NULL;
