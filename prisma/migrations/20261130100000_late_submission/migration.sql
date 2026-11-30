-- AlterTable
ALTER TABLE `izin_type_settings` ADD COLUMN `lateSubmissionMode` ENUM('KUNCI', 'TANDAI_TERLAMBAT', 'TANGGAL_BESOK') NOT NULL DEFAULT 'KUNCI';

-- AlterTable
ALTER TABLE `overtime_requests` ADD COLUMN `lateSubmitted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lateSubmissionReason` TEXT NULL;

-- AlterTable
ALTER TABLE `office_exit_requests` ADD COLUMN `lateSubmitted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lateSubmissionReason` TEXT NULL;

-- AlterTable
ALTER TABLE `early_leave_requests` ADD COLUMN `lateSubmitted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lateSubmissionReason` TEXT NULL;

-- AlterTable
ALTER TABLE `late_arrival_requests` ADD COLUMN `lateSubmitted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lateSubmissionReason` TEXT NULL;

-- AlterTable
ALTER TABLE `sick_leave_requests` ADD COLUMN `lateSubmitted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lateSubmissionReason` TEXT NULL;
