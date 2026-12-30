ALTER TABLE `early_leave_requests` ADD COLUMN `actualLeaveAt` DATETIME(3) NULL,
    ADD COLUMN `actualLeaveLocation` VARCHAR(100) NULL;
