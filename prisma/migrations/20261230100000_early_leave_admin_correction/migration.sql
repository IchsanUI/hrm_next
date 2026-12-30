ALTER TABLE `early_leave_requests` ADD COLUMN `actualLeaveByAdmin` VARCHAR(191) NULL,
    ADD COLUMN `actualLeaveByAdminAt` DATETIME(3) NULL;
