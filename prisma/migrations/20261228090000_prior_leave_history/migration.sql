-- Riwayat cuti seumur bekerja sebelum HRIS (migrasi sistem lama)
ALTER TABLE `employees`
    ADD COLUMN `priorHajiYear` INTEGER NULL,
    ADD COLUMN `priorUmrohYear` INTEGER NULL,
    ADD COLUMN `priorCutiBesarCount` INTEGER NOT NULL DEFAULT 0;
