-- Pengumuman otomatis hari libur
ALTER TABLE `national_holidays`
    ADD COLUMN `announcementMessage` TEXT NULL,
    ADD COLUMN `announcementSentAt` DATETIME(3) NULL,
    ADD COLUMN `announcementPublicId` VARCHAR(40) NULL;

CREATE TABLE `holiday_announcement_settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `daysBefore` INTEGER NOT NULL DEFAULT 1,
    `sendHour` INTEGER NOT NULL DEFAULT 7,
    `pinned` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
