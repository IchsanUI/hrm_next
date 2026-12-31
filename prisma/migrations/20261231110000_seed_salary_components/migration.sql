-- Data awal Komponen Gaji (29 komponen: pendapatan tetap, pendapatan tidak
-- tetap, potongan, pinjaman) — sama dengan konfigurasi yang dipakai saat
-- pengembangan. HANYA diisi kalau tabel masih kosong (instalasi baru),
-- jadi database yang komponennya sudah diatur manual tidak tersentuh.
-- Urutan baris penting: komponen persentase merujuk komponen dasar
-- (baseComponentId) yang harus sudah ada lebih dulu.
INSERT INTO `salary_components`
  (`id`, `name`, `category`, `calculationType`, `percentageValue`, `baseComponentId`, `includedInBruto`, `isTaxable`, `isBaseSalary`, `displayOrder`, `isActive`, `createdAt`, `updatedAt`)
SELECT seed.id, seed.name, seed.category, seed.calculationType, seed.percentageValue, seed.baseComponentId, seed.includedInBruto, seed.isTaxable, seed.isBaseSalary, seed.displayOrder, seed.isActive, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM (
  SELECT 1 AS id, 'Gaji Pokok' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 1 AS isBaseSalary, 1 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 2 AS id, 'Tunjangan Istri' AS name, 'PENDAPATAN_TETAP' AS category, 'PERSENTASE' AS calculationType, 10 AS percentageValue, 1 AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 2 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 3 AS id, 'Tunjangan Anak' AS name, 'PENDAPATAN_TETAP' AS category, 'PERSENTASE' AS calculationType, 10 AS percentageValue, 1 AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 3 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 4 AS id, 'Tunjangan Jabatan' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 4 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 5 AS id, 'Tunjangan Perumahan' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 5 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 6 AS id, 'Tunjangan Pangan' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 6 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 7 AS id, 'Tunjangan Kemahalan' AS name, 'PENDAPATAN_TETAP' AS category, 'PERSENTASE' AS calculationType, 12.5 AS percentageValue, 1 AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 7 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 8 AS id, 'Tunjangan Kehadiran' AS name, 'PENDAPATAN_TETAP' AS category, 'KEHADIRAN' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 8 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 9 AS id, 'Tunjangan Pulsa' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 9 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 10 AS id, 'Tunjangan BBM' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 10 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 11 AS id, 'Subsidi Penyesuaian' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 11 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 12 AS id, 'BPJS TN (Perusahaan)' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 12 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 13 AS id, 'BPJS Kes (Perusahaan)' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 13 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 14 AS id, 'Tunjangan PPh 21' AS name, 'PENDAPATAN_TETAP' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 14 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 15 AS id, 'Insentif' AS name, 'PENDAPATAN_TIDAK_TETAP' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 0 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 15 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 16 AS id, 'Lembur' AS name, 'PENDAPATAN_TIDAK_TETAP' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 0 AS includedInBruto, 1 AS isTaxable, 0 AS isBaseSalary, 16 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 17 AS id, 'SPPD' AS name, 'PENDAPATAN_TIDAK_TETAP' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 0 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 17 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 18 AS id, 'Klaim Kesehatan' AS name, 'PENDAPATAN_TIDAK_TETAP' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 0 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 18 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 19 AS id, 'PPh 21' AS name, 'POTONGAN' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 19 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 20 AS id, 'BPJS Ketenagakerjaan (3%)' AS name, 'POTONGAN' AS category, 'PERSENTASE' AS calculationType, 3 AS percentageValue, 12 AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 20 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 21 AS id, 'BPJS Ketenagakerjaan (6.24%)' AS name, 'POTONGAN' AS category, 'PERSENTASE' AS calculationType, 6.24 AS percentageValue, 12 AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 21 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 22 AS id, 'BPJS Kesehatan (4%)' AS name, 'POTONGAN' AS category, 'PERSENTASE' AS calculationType, 4 AS percentageValue, 13 AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 22 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 23 AS id, 'BPJS Kesehatan (1%)' AS name, 'POTONGAN' AS category, 'PERSENTASE' AS calculationType, 1 AS percentageValue, 13 AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 23 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 24 AS id, 'Baznas & Infaq' AS name, 'POTONGAN' AS category, 'NOMINAL_TETAP' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 24 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 25 AS id, 'Pot. Kehadiran / Punishment' AS name, 'POTONGAN' AS category, 'KEHADIRAN' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 25 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 26 AS id, 'Kredit 1 Ke' AS name, 'PINJAMAN' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 26 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 27 AS id, 'Kredit 2 Ke' AS name, 'PINJAMAN' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 27 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 28 AS id, 'Kredit 3 Ke' AS name, 'PINJAMAN' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 28 AS displayOrder, 1 AS isActive
  UNION ALL
  SELECT 29 AS id, 'Kredit ke 4' AS name, 'PINJAMAN' AS category, 'MANUAL_PERIODE' AS calculationType, NULL AS percentageValue, NULL AS baseComponentId, 1 AS includedInBruto, 0 AS isTaxable, 0 AS isBaseSalary, 29 AS displayOrder, 1 AS isActive
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM `salary_components`)
ORDER BY seed.id;
