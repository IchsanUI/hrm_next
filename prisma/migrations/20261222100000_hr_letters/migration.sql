-- CreateTable
CREATE TABLE `hr_letters` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `publicId` VARCHAR(191) NOT NULL,
    `type` ENUM('SKK') NOT NULL DEFAULT 'SKK',
    `status` ENUM('MENUNGGU', 'MENUNGGU_TTD', 'TERBIT', 'DITOLAK', 'DIBATALKAN') NOT NULL DEFAULT 'MENUNGGU',
    `employeeId` INTEGER NOT NULL,
    `language` ENUM('ID', 'EN') NOT NULL DEFAULT 'ID',
    `purposeKey` VARCHAR(30) NOT NULL,
    `purposeText` VARCHAR(200) NOT NULL,
    `note` VARCHAR(500) NULL,
    `requestedByUserId` INTEGER NULL,
    `createdByHr` BOOLEAN NOT NULL DEFAULT false,
    `letterNumber` VARCHAR(100) NULL,
    `sequence` INTEGER NULL,
    `year` INTEGER NULL,
    `issuedAt` DATETIME(3) NULL,
    `validUntil` DATE NULL,
    `signerEmployeeId` INTEGER NULL,
    `signerName` VARCHAR(191) NULL,
    `signerTitle` VARCHAR(150) NULL,
    `signerTitleEn` VARCHAR(150) NULL,
    `snapshot` JSON NULL,
    `processedByUserId` INTEGER NULL,
    `processedAt` DATETIME(3) NULL,
    `signedAt` DATETIME(3) NULL,
    `rejectReason` VARCHAR(500) NULL,
    `cancelReason` VARCHAR(500) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `hr_letters_publicId_key`(`publicId`),
    UNIQUE INDEX `hr_letters_letterNumber_key`(`letterNumber`),
    INDEX `hr_letters_employeeId_createdAt_idx`(`employeeId`, `createdAt`),
    INDEX `hr_letters_status_idx`(`status`),
    INDEX `hr_letters_signerEmployeeId_status_idx`(`signerEmployeeId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `hr_letter_counters` (
    `type` ENUM('SKK') NOT NULL,
    `year` INTEGER NOT NULL,
    `lastSeq` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`type`, `year`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `hr_letter_settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `skkSignerEmployeeId` INTEGER NULL,
    `skkSignerTitle` VARCHAR(150) NOT NULL DEFAULT 'Kepala Bagian SDM',
    `skkSignerTitleEn` VARCHAR(150) NOT NULL DEFAULT 'Head of Human Resources Division',
    `skkNumberFormat` VARCHAR(100) NOT NULL DEFAULT '{nomor}/SKK/SDM/{bulan_romawi}/{tahun}',
    `skkValidityMonths` INTEGER NOT NULL DEFAULT 3,
    `skkApprovalMode` ENUM('HR_ONLY', 'HR_THEN_SIGNER') NOT NULL DEFAULT 'HR_ONLY',
    `updatedAt` DATETIME(3) NOT NULL,
    `updatedByUserId` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `hr_letters` ADD CONSTRAINT `hr_letters_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

