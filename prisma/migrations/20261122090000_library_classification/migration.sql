-- AlterTable
ALTER TABLE `library_documents` ADD COLUMN `classification` ENUM('UMUM', 'TERBATAS', 'RAHASIA') NOT NULL DEFAULT 'UMUM';

-- CreateTable
CREATE TABLE `library_document_access` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `documentId` INTEGER NOT NULL,
    `departmentId` INTEGER NULL,
    `employeeId` INTEGER NULL,

    INDEX `library_document_access_documentId_idx`(`documentId`),
    INDEX `library_document_access_departmentId_idx`(`departmentId`),
    INDEX `library_document_access_employeeId_idx`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `library_documents_classification_idx` ON `library_documents`(`classification`);

-- AddForeignKey
ALTER TABLE `library_document_access` ADD CONSTRAINT `library_document_access_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `library_documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `library_document_access` ADD CONSTRAINT `library_document_access_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `departments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `library_document_access` ADD CONSTRAINT `library_document_access_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
