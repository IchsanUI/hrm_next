-- AlterTable
ALTER TABLE `attendance_devices` ADD COLUMN `lastSyncedAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `attendance_settings` ADD COLUMN `checkInReminderEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `checkInReminderGraceMinutes` INTEGER NOT NULL DEFAULT 15,
    ADD COLUMN `checkOutReminderEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `checkOutReminderGraceMinutes` INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE `attendance_reminders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `date` DATE NOT NULL,
    `type` ENUM('CHECK_IN', 'CHECK_OUT') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `attendance_reminders_employeeId_date_type_key`(`employeeId`, `date`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `attendance_reminders` ADD CONSTRAINT `attendance_reminders_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

