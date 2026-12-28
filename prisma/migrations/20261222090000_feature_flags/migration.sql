-- CreateTable
CREATE TABLE `feature_flags` (
    `key` VARCHAR(50) NOT NULL,
    `status` ENUM('AKTIF', 'PENGEMBANGAN', 'PEMELIHARAAN') NOT NULL DEFAULT 'AKTIF',
    `message` VARCHAR(200) NULL,
    `availableText` VARCHAR(100) NULL,
    `activateAt` DATETIME(3) NULL,
    `announceOnActivate` BOOLEAN NOT NULL DEFAULT false,
    `announceTitle` VARCHAR(200) NULL,
    `announceBody` TEXT NULL,
    `updatedAt` DATETIME(3) NOT NULL,
    `updatedByUserId` INTEGER NULL,

    INDEX `feature_flags_status_activateAt_idx`(`status`, `activateAt`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

