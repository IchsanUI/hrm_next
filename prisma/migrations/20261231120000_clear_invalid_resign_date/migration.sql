-- Tanggal resign tidak masuk akal (mis. 0001-01-01, sisa "tanggal kosong"
-- dari impor data lama) membuat pegawai aktif dianggap sudah keluar sejak
-- tahun 1, sehingga hilang dari Dashboard Absensi, laporan kehadiran, dan
-- Pengingat Absen. Dikosongkan; validasi form pegawai kini menolak nilai ini.
UPDATE `employees` SET `resignDate` = NULL WHERE `resignDate` < '1900-01-01';
