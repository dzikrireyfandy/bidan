-- =====================================================================
-- 28_ftsd_medical_center.sql
-- Ekspansi Data Master, Unit Spesialis, Bangsal & Bed, Staf Medis,
-- Jadwal Poliklinik, Penunjang Lab/Radiologi, Aset, dan Armada Ambulans
-- untuk FTSD Medical Center (Rumah Sakit Umum FTSD).
-- Idempoten & aman terhadap data PMB Bidan yang sudah ada.
-- =====================================================================
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

-- Pastikan prosedur rawat inap inti selalu tersedia di environment manapun
CREATE OR ALTER PROCEDURE dbo.sp_pulang_rawat_inap
    @rawat_inap_id  UNIQUEIDENTIFIER,
    @cara_keluar    VARCHAR(20),
    @catatan_pulang NVARCHAR(MAX) = NULL,
    @kode_hasil     INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET @kode_hasil = 0;

    DECLARE @kunjungan_id UNIQUEIDENTIFIER, @bed_id UNIQUEIDENTIFIER;
    SELECT @kunjungan_id = kunjungan_id, @bed_id = bed_id
      FROM dbo.Rawat_Inap
     WHERE rawat_inap_id = @rawat_inap_id AND tgl_keluar IS NULL;

    IF @kunjungan_id IS NULL
    BEGIN
        SET @kode_hasil = -1;
        RETURN;
    END

    BEGIN TRY
        BEGIN TRAN;
        UPDATE dbo.Rawat_Inap
           SET tgl_keluar = CAST(SYSDATETIME() AS DATE),
               catatan_pulang = @catatan_pulang
         WHERE rawat_inap_id = @rawat_inap_id;

        UPDATE dbo.Tempat_Tidur
           SET status = 'KOSONG'
         WHERE bed_id = @bed_id;

        UPDATE dbo.Kunjungan
           SET tgl_keluar = CAST(SYSDATETIME() AS DATE),
               cara_keluar = @cara_keluar,
               status = 'SELESAI'
         WHERE kunjungan_id = @kunjungan_id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        SET @kode_hasil = -2;
        THROW;
    END CATCH
END;
GO

BEGIN TRAN;

-- 1. Profil Resmi Rumah Sakit: FTSD Medical Center (Rumah Sakit Umum FTSD)
DECLARE @rs UNIQUEIDENTIFIER = (SELECT TOP 1 rumah_sakit_id FROM dbo.Rumah_Sakit ORDER BY rumah_sakit_id);
IF @rs IS NULL
BEGIN
    SET @rs = NEWID();
    INSERT INTO dbo.Rumah_Sakit (rumah_sakit_id, kode_rs, nama, kelas, jenis, no_izin, alamat, telepon)
    VALUES (
        @rs,
        'RSU-FTSD',
        N'FTSD Medical Center (Rumah Sakit Umum FTSD)',
        'B',
        'UMUM',
        'IZN-RSU-FTSD-2026',
        N'Jl. Ir. Sutami No. 36A, Kecamatan Jebres, Kota Surakarta, Jawa Tengah 57126',
        '0271646994'
    );
END
ELSE
BEGIN
    UPDATE dbo.Rumah_Sakit
       SET kode_rs = 'RSU-FTSD',
           nama = N'FTSD Medical Center (Rumah Sakit Umum FTSD)',
           kelas = 'B',
           jenis = 'UMUM',
           no_izin = 'IZN-RSU-FTSD-2026',
           alamat = N'Jl. Ir. Sutami No. 36A, Kecamatan Jebres, Kota Surakarta, Jawa Tengah 57126',
           telepon = '0271646994'
     WHERE rumah_sakit_id = @rs;
END

-- 2. Gedung Kampus Medis
IF NOT EXISTS (SELECT 1 FROM dbo.Gedung WHERE kode = 'GD-UTAMA')
    INSERT INTO dbo.Gedung (gedung_id, rumah_sakit_id, kode, nama, jumlah_lantai)
    VALUES (NEWID(), @rs, 'GD-UTAMA', N'Gedung Pusat Rawat Jalan & Diagnostik', 4);

IF NOT EXISTS (SELECT 1 FROM dbo.Gedung WHERE kode = 'GD-DARURAT')
    INSERT INTO dbo.Gedung (gedung_id, rumah_sakit_id, kode, nama, jumlah_lantai)
    VALUES (NEWID(), @rs, 'GD-DARURAT', N'Gedung IGD, Bedah Sentral & Intensif', 3);

IF NOT EXISTS (SELECT 1 FROM dbo.Gedung WHERE kode = 'GD-RANAP')
    INSERT INTO dbo.Gedung (gedung_id, rumah_sakit_id, kode, nama, jumlah_lantai)
    VALUES (NEWID(), @rs, 'GD-RANAP', N'Paviliun Rawat Inap Terpadu', 5);

DECLARE @gd_utama   UNIQUEIDENTIFIER = (SELECT TOP 1 gedung_id FROM dbo.Gedung WHERE kode = 'GD-UTAMA');
DECLARE @gd_darurat UNIQUEIDENTIFIER = (SELECT TOP 1 gedung_id FROM dbo.Gedung WHERE kode = 'GD-DARURAT');
DECLARE @gd_ranap   UNIQUEIDENTIFIER = (SELECT TOP 1 gedung_id FROM dbo.Gedung WHERE kode = 'GD-RANAP');

-- 3. Unit Pelayanan Rumah Sakit (tanpa mengubah unit lama agar fe-bidan tetap kompatibel)
MERGE dbo.Unit_Pelayanan AS target
USING (VALUES
    ('IGD',       N'Instalasi Gawat Darurat 24 Jam',          'IGD'),
    ('POLI-PD',   N'Poliklinik Penyakit Dalam',               'POLI'),
    ('POLI-ANK',  N'Poliklinik Kesehatan Anak',               'POLI'),
    ('POLI-BDH',  N'Poliklinik Bedah Umum',                   'POLI'),
    ('POLI-JTG',  N'Poliklinik Jantung & Pembuluh Darah',     'POLI'),
    ('POLI-SRF',  N'Poliklinik Saraf & Neurologi',            'POLI'),
    ('OK',        N'Instalasi Bedah Sentral (Kamar Operasi)', 'PENUNJANG'),
    ('ICU',       N'Instalasi Perawatan Intensif (ICU)',      'RAWAT_INAP'),
    ('LAB',       N'Laboratorium Patologi Klinik',            'PENUNJANG'),
    ('RAD',       N'Instalasi Radiologi & Pencitraan Medis',  'PENUNJANG')
) AS src(kode, nama, jenis)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (unit_id, rumah_sakit_id, kode, nama, jenis, aktif)
    VALUES (NEWID(), @rs, src.kode, src.nama, src.jenis, 1);

DECLARE @u_igd   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'IGD');
DECLARE @u_pd    UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'POLI-PD');
DECLARE @u_ank   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'POLI-ANK');
DECLARE @u_bdh   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'POLI-BDH');
DECLARE @u_jtg   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'POLI-JTG');
DECLARE @u_srf   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'POLI-SRF');
DECLARE @u_ok    UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'OK');
DECLARE @u_icu   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'ICU');
DECLARE @u_lab   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'LAB');
DECLARE @u_rad   UNIQUEIDENTIFIER = (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'RAD');
DECLARE @u_ranap UNIQUEIDENTIFIER = COALESCE(
    (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode IN ('RAWAT', 'RANAP')),
    @u_icu
);
DECLARE @u_farm  UNIQUEIDENTIFIER = COALESCE(
    (SELECT TOP 1 unit_id FROM dbo.Unit_Pelayanan WHERE kode = 'FARMASI'),
    @u_lab
);

-- 4. Kelas Perawatan
MERGE dbo.Kelas_Perawatan AS target
USING (VALUES
    ('VVIP', N'Paviliun VVIP', 1),
    ('VIP',  N'Paviliun VIP',  2),
    ('KLS1', N'Kelas I',       3),
    ('KLS2', N'Kelas II',      4),
    ('KLS3', N'Kelas III',     5),
    ('ICU',  N'Intensif ICU',  6)
) AS src(kode, nama, urutan)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (kelas_id, kode, nama, urutan) VALUES (NEWID(), src.kode, src.nama, src.urutan);

DECLARE @k_vvip UNIQUEIDENTIFIER = (SELECT TOP 1 kelas_id FROM dbo.Kelas_Perawatan WHERE kode = 'VVIP');
DECLARE @k_vip  UNIQUEIDENTIFIER = (SELECT TOP 1 kelas_id FROM dbo.Kelas_Perawatan WHERE kode = 'VIP');
DECLARE @k_kls1 UNIQUEIDENTIFIER = (SELECT TOP 1 kelas_id FROM dbo.Kelas_Perawatan WHERE kode = 'KLS1');
DECLARE @k_kls2 UNIQUEIDENTIFIER = (SELECT TOP 1 kelas_id FROM dbo.Kelas_Perawatan WHERE kode = 'KLS2');
DECLARE @k_kls3 UNIQUEIDENTIFIER = (SELECT TOP 1 kelas_id FROM dbo.Kelas_Perawatan WHERE kode = 'KLS3');
DECLARE @k_icu  UNIQUEIDENTIFIER = (SELECT TOP 1 kelas_id FROM dbo.Kelas_Perawatan WHERE kode = 'ICU');

-- 5. Ruangan Poliklinik, IGD, Kamar Operasi, Bangsal Rawat Inap, Penunjang & Pemulasaran
MERGE dbo.Ruangan AS target
USING (VALUES
    ('RG-IGD-01',     @u_igd,   @gd_darurat, N'Ruang Triase & Resusitasi IGD',      'IGD',       1, 8, 'AKTIF'),
    ('RG-OK-01',      @u_ok,    @gd_darurat, N'Kamar Operasi Mayor 1',              'OK',        2, 1, 'AKTIF'),
    ('RG-OK-02',      @u_ok,    @gd_darurat, N'Kamar Operasi Mayor 2',              'OK',        2, 1, 'AKTIF'),
    ('RG-ICU-01',     @u_icu,   @gd_darurat, N'Ruang Intensif ICU Terpadu',         'BANGSAL',   3, 4, 'AKTIF'),
    ('RG-VVIP-01',    @u_ranap, @gd_ranap,   N'Paviliun Cendana VVIP',              'BANGSAL',   5, 3, 'AKTIF'),
    ('RG-VIP-01',     @u_ranap, @gd_ranap,   N'Paviliun Cendana VIP',               'BANGSAL',   4, 4, 'AKTIF'),
    ('RG-KLS1-01',    @u_ranap, @gd_ranap,   N'Bangsal Meranti Kelas I',            'BANGSAL',   3, 4, 'AKTIF'),
    ('RG-KLS2-01',    @u_ranap, @gd_ranap,   N'Bangsal Meranti Kelas II',           'BANGSAL',   2, 4, 'AKTIF'),
    ('RG-KLS3-01',    @u_ranap, @gd_ranap,   N'Bangsal Anggrek Kelas III',          'BANGSAL',   1, 6, 'AKTIF'),
    ('RG-POLI-PD',    @u_pd,    @gd_utama,   N'Klinik Spesialis Penyakit Dalam',    'POLI',      2, 2, 'AKTIF'),
    ('RG-POLI-ANK',   @u_ank,   @gd_utama,   N'Klinik Spesialis Anak',              'POLI',      2, 2, 'AKTIF'),
    ('RG-POLI-BDH',   @u_bdh,   @gd_utama,   N'Klinik Spesialis Bedah Umum',        'POLI',      2, 2, 'AKTIF'),
    ('RG-POLI-JTG',   @u_jtg,   @gd_utama,   N'Klinik Spesialis Jantung',           'POLI',      3, 2, 'AKTIF'),
    ('RG-POLI-SRF',   @u_srf,   @gd_utama,   N'Klinik Spesialis Saraf',             'POLI',      3, 2, 'AKTIF'),
    ('RG-LAB-01',     @u_lab,   @gd_utama,   N'Laboratorium Patologi Klinik',       'PENUNJANG', 1, 4, 'AKTIF'),
    ('RG-RAD-01',     @u_rad,   @gd_utama,   N'Ruang Radiologi & CT-Scan',          'PENUNJANG', 1, 3, 'AKTIF'),
    ('RG-JENAZAH-01', @u_igd,   @gd_darurat, N'Instalasi Pemulasaran Jenazah',      'PENUNJANG', 1, 2, 'AKTIF')
) AS src(kode, unit_id, gedung_id, nama, jenis, lantai, kapasitas, status)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (ruangan_id, unit_id, gedung_id, kode, nama, jenis, lantai, kapasitas, status)
    VALUES (NEWID(), src.unit_id, src.gedung_id, src.kode, src.nama, src.jenis, src.lantai, src.kapasitas, src.status);

-- 6. Tempat Tidur Rawat Inap & ICU
DECLARE @rg_icu  UNIQUEIDENTIFIER = (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-ICU-01');
DECLARE @rg_vvip UNIQUEIDENTIFIER = (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-VVIP-01');
DECLARE @rg_vip  UNIQUEIDENTIFIER = (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-VIP-01');
DECLARE @rg_k1   UNIQUEIDENTIFIER = (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-KLS1-01');
DECLARE @rg_k2   UNIQUEIDENTIFIER = (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-KLS2-01');
DECLARE @rg_k3   UNIQUEIDENTIFIER = (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-KLS3-01');

MERGE dbo.Tempat_Tidur AS target
USING (VALUES
    (@rg_icu,  @k_icu,  'ICU-01'), (@rg_icu,  @k_icu,  'ICU-02'), (@rg_icu,  @k_icu,  'ICU-03'), (@rg_icu,  @k_icu,  'ICU-04'),
    (@rg_vvip, @k_vvip, 'VVIP-01'),(@rg_vvip, @k_vvip, 'VVIP-02'),(@rg_vvip, @k_vvip, 'VVIP-03'),
    (@rg_vip,  @k_vip,  'VIP-01'), (@rg_vip,  @k_vip,  'VIP-02'), (@rg_vip,  @k_vip,  'VIP-03'), (@rg_vip,  @k_vip,  'VIP-04'),
    (@rg_k1,   @k_kls1, 'K1-01'),  (@rg_k1,   @k_kls1, 'K1-02'),  (@rg_k1,   @k_kls1, 'K1-03'),  (@rg_k1,   @k_kls1, 'K1-04'),
    (@rg_k2,   @k_kls2, 'K2-01'),  (@rg_k2,   @k_kls2, 'K2-02'),  (@rg_k2,   @k_kls2, 'K2-03'),  (@rg_k2,   @k_kls2, 'K2-04'),
    (@rg_k3,   @k_kls3, 'K3-01'),  (@rg_k3,   @k_kls3, 'K3-02'),  (@rg_k3,   @k_kls3, 'K3-03'),  (@rg_k3,   @k_kls3, 'K3-04'),
    (@rg_k3,   @k_kls3, 'K3-05'),  (@rg_k3,   @k_kls3, 'K3-06')
) AS src(ruangan_id, kelas_id, no_bed)
ON target.ruangan_id = src.ruangan_id AND target.no_bed = src.no_bed
WHEN NOT MATCHED THEN
    INSERT (bed_id, ruangan_id, kelas_id, no_bed, status)
    VALUES (NEWID(), src.ruangan_id, src.kelas_id, src.no_bed, 'KOSONG');

-- 7. Profesi & Spesialisasi Medis
MERGE dbo.Profesi AS target
USING (VALUES
    ('DOKTER_SP',  N'Dokter Spesialis',       'MEDIS'),
    ('DOKTER_UMUM',N'Dokter Umum',            'MEDIS'),
    ('PERAWAT',    N'Perawat Klinis',         'MEDIS'),
    ('ANALIS_LAB', N'Analis Laboratorium',    'PENUNJANG'),
    ('RADIOLOG',   N'Radiografer / Radiolog', 'PENUNJANG'),
    ('SOPIR',      N'Pengemudi Ambulans',     'NON_MEDIS')
) AS src(kode, nama, kategori)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (profesi_id, kode, nama, kategori) VALUES (NEWID(), src.kode, src.nama, src.kategori);

MERGE dbo.Spesialisasi AS target
USING (VALUES
    ('SP-PD',  N'Spesialis Penyakit Dalam (Sp.PD)'),
    ('SP-ANK', N'Spesialis Kesehatan Anak (Sp.A)'),
    ('SP-BDH', N'Spesialis Bedah Umum (Sp.B)'),
    ('SP-JTG', N'Spesialis Jantung & Pembuluh Darah (Sp.JP)'),
    ('SP-SRF', N'Spesialis Saraf / Neurologi (Sp.N)'),
    ('SP-RAD', N'Spesialis Radiologi (Sp.Rad)'),
    ('SP-PK',  N'Spesialis Patologi Klinik (Sp.PK)')
) AS src(kode, nama)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (spesialisasi_id, kode, nama) VALUES (NEWID(), src.kode, src.nama);

DECLARE @pf_sp    UNIQUEIDENTIFIER = (SELECT TOP 1 profesi_id FROM dbo.Profesi WHERE kode = 'DOKTER_SP');
DECLARE @pf_umum  UNIQUEIDENTIFIER = COALESCE((SELECT TOP 1 profesi_id FROM dbo.Profesi WHERE kode = 'DOKTER_UMUM'), (SELECT TOP 1 profesi_id FROM dbo.Profesi WHERE kode = 'DOKTER'));
DECLARE @pf_prw   UNIQUEIDENTIFIER = (SELECT TOP 1 profesi_id FROM dbo.Profesi WHERE kode = 'PERAWAT');
DECLARE @pf_adm   UNIQUEIDENTIFIER = (SELECT TOP 1 profesi_id FROM dbo.Profesi WHERE kode = 'ADMIN');

-- 8. Staf Medis & Tenaga Kesehatan Rumah Sakit
MERGE dbo.Staf AS target
USING (VALUES
    ('NIP-RS-101', N'dr. Hendra Wijaya, Sp.PD',        'L', '1980-04-12', '081227100101', N'Jl. Slamet Riyadi No. 120, Surakarta', @pf_sp,   @u_pd,    N'Dokter Spesialis Penyakit Dalam', 'TETAP', '2021-02-01', 'hendra.sppd@ftsd-mc.id'),
    ('NIP-RS-102', N'dr. Ratna Kartika, Sp.A',         'P', '1983-08-21', '081227100102', N'Jl. Adi Sucipto No. 45, Surakarta',    @pf_sp,   @u_ank,   N'Dokter Spesialis Anak',           'TETAP', '2021-06-15', 'ratna.spa@ftsd-mc.id'),
    ('NIP-RS-103', N'dr. Bagus Prasetyo, Sp.B',        'L', '1979-11-05', '081227100103', N'Jl. Dr. Rajiman No. 88, Surakarta',    @pf_sp,   @u_bdh,   N'Dokter Spesialis Bedah Umum',     'TETAP', '2020-09-10', 'bagus.spb@ftsd-mc.id'),
    ('NIP-RS-104', N'dr. Aris Munandar, Sp.JP',        'L', '1978-02-18', '081227100104', N'Jl. Yosodipuro No. 31, Surakarta',     @pf_sp,   @u_jtg,   N'Dokter Spesialis Jantung',        'TETAP', '2022-01-10', 'aris.spjp@ftsd-mc.id'),
    ('NIP-RS-105', N'dr. Nadia Kusumawardhani, Sp.N',  'P', '1985-07-09', '081227100105', N'Jl. Honggowongso No. 19, Surakarta',   @pf_sp,   @u_srf,   N'Dokter Spesialis Saraf',          'TETAP', '2022-05-01', 'nadia.spn@ftsd-mc.id'),
    ('NIP-RS-106', N'dr. Fajar Nugroho',               'L', '1991-03-25', '081227100106', N'Jl. Kolonel Sutarto No. 62, Surakarta',@pf_umum, @u_igd,   N'Dokter Jaga IGD 24 Jam',          'TETAP', '2023-03-01', 'fajar.igd@ftsd-mc.id'),
    ('NIP-RS-201', N'Ns. Dimas Saputra, S.Kep',        'L', '1993-09-14', '081227100201', N'Jl. Ki Hajar Dewantara No. 14, Solo',  @pf_prw,  @u_ranap, N'Kepala Perawat Rawat Inap & IGD', 'TETAP', '2022-08-01', 'dimas.perawat@ftsd-mc.id'),
    ('NIP-RS-301', N'Ayu Pratiwi, A.Md.RMIK',          'P', '1996-12-03', '081227100301', N'Jl. Surya Utama No. 9, Jebres, Solo',  @pf_adm,  @u_igd,   N'Petugas Admisi & Rekam Medis RS', 'TETAP', '2023-01-15', 'ayu.admisi@ftsd-mc.id')
) AS src(nip, nama, jk, tgl_lahir, telp, alamat, profesi_id, unit_id, jabatan, status_kep, tgl_masuk, email)
ON target.nip = src.nip
WHEN NOT MATCHED THEN
    INSERT (staf_id, nip, nama, jenis_kelamin, tgl_lahir, no_telepon, alamat, profesi_id, unit_id, jabatan, status_kepegawaian, tgl_masuk, aktif, email)
    VALUES (NEWID(), src.nip, src.nama, src.jk, src.tgl_lahir, src.telp, src.alamat, src.profesi_id, src.unit_id, src.jabatan, src.status_kep, src.tgl_masuk, 1, src.email);

-- Registrasi STR/SIP pada Staf_Medis
INSERT INTO dbo.Staf_Medis (staf_id, no_str, masa_berlaku_str, no_sip, spesialisasi_id)
SELECT s.staf_id, v.str_no, '2029-12-31', v.sip_no, sp.spesialisasi_id
  FROM (VALUES
    ('NIP-RS-101', 'STR-33-101-2026', 'SIP-503/101/RS-FTSD/2026', 'SP-PD'),
    ('NIP-RS-102', 'STR-33-102-2026', 'SIP-503/102/RS-FTSD/2026', 'SP-ANK'),
    ('NIP-RS-103', 'STR-33-103-2026', 'SIP-503/103/RS-FTSD/2026', 'SP-BDH'),
    ('NIP-RS-104', 'STR-33-104-2026', 'SIP-503/104/RS-FTSD/2026', 'SP-JTG'),
    ('NIP-RS-105', 'STR-33-105-2026', 'SIP-503/105/RS-FTSD/2026', 'SP-SRF'),
    ('NIP-RS-106', 'STR-33-106-2026', 'SIP-503/106/RS-FTSD/2026', NULL)
  ) v(nip, str_no, sip_no, sp_kode)
  JOIN dbo.Staf s ON s.nip = v.nip
  LEFT JOIN dbo.Spesialisasi sp ON sp.kode = v.sp_kode
 WHERE NOT EXISTS (SELECT 1 FROM dbo.Staf_Medis sm WHERE sm.staf_id = s.staf_id);

-- Set Direktur RS ke dr. Hendra Wijaya, Sp.PD bila belum terisi
UPDATE dbo.Rumah_Sakit
   SET direktur_staf_id = COALESCE(direktur_staf_id, (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-101'))
 WHERE rumah_sakit_id = @rs;

-- 9. Pastikan akun demo multi-role RS tersedia (password: "password") tanpa menimpa akun fe-bidan existing
DECLARE @hash VARCHAR(200) = '$2b$10$gLB.IC2D/Q6qqGH5laEcR.TAVsmkw0EGgYdFzJqm1EuhEyTVdRPCm';
DECLARE @pr_super  UNIQUEIDENTIFIER = (SELECT TOP 1 peran_id FROM dbo.Peran WHERE kode = 'SUPERADMIN');
DECLARE @pr_admin  UNIQUEIDENTIFIER = (SELECT TOP 1 peran_id FROM dbo.Peran WHERE kode = 'ADMIN_LOKAL');
DECLARE @pr_dokter UNIQUEIDENTIFIER = (SELECT TOP 1 peran_id FROM dbo.Peran WHERE kode = 'DOKTER');
DECLARE @pr_staff  UNIQUEIDENTIFIER = (SELECT TOP 1 peran_id FROM dbo.Peran WHERE kode = 'STAFF');

IF NOT EXISTS (SELECT 1 FROM dbo.Akun_Pengguna WHERE username = 'superadmin_rs')
    INSERT INTO dbo.Akun_Pengguna (akun_id, staf_id, peran_id, username, password_hash, aktif, percobaan_gagal, sub_peran)
    VALUES (NEWID(), (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-101'), @pr_super, 'superadmin_rs', @hash, 1, 0, NULL);
ELSE
    UPDATE dbo.Akun_Pengguna SET password_hash = @hash, aktif = 1, percobaan_gagal = 0, terkunci_sampai = NULL WHERE username = 'superadmin_rs';

IF NOT EXISTS (SELECT 1 FROM dbo.Akun_Pengguna WHERE username = 'admin_rs')
    INSERT INTO dbo.Akun_Pengguna (akun_id, staf_id, peran_id, username, password_hash, aktif, percobaan_gagal, sub_peran)
    VALUES (NEWID(), (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-301'), @pr_admin, 'admin_rs', @hash, 1, 0, NULL);
ELSE
    UPDATE dbo.Akun_Pengguna SET password_hash = @hash, aktif = 1, percobaan_gagal = 0, terkunci_sampai = NULL WHERE username = 'admin_rs';

IF NOT EXISTS (SELECT 1 FROM dbo.Akun_Pengguna WHERE username = 'dokter')
    INSERT INTO dbo.Akun_Pengguna (akun_id, staf_id, peran_id, username, password_hash, aktif, percobaan_gagal, sub_peran)
    VALUES (NEWID(), (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-101'), @pr_dokter, 'dokter', @hash, 1, 0, NULL);
ELSE
    UPDATE dbo.Akun_Pengguna SET password_hash = @hash, aktif = 1, percobaan_gagal = 0, terkunci_sampai = NULL WHERE username = 'dokter';

IF NOT EXISTS (SELECT 1 FROM dbo.Akun_Pengguna WHERE username = 'perawat')
    INSERT INTO dbo.Akun_Pengguna (akun_id, staf_id, peran_id, username, password_hash, aktif, percobaan_gagal, sub_peran)
    VALUES (NEWID(), (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-201'), @pr_staff, 'perawat', @hash, 1, 0, 'PERAWAT');
ELSE
    UPDATE dbo.Akun_Pengguna SET password_hash = @hash, aktif = 1, percobaan_gagal = 0, terkunci_sampai = NULL WHERE username = 'perawat';

IF NOT EXISTS (SELECT 1 FROM dbo.Akun_Pengguna WHERE username = 'resepsionis')
    INSERT INTO dbo.Akun_Pengguna (akun_id, staf_id, peran_id, username, password_hash, aktif, percobaan_gagal, sub_peran)
    VALUES (NEWID(), (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-301'), @pr_staff, 'resepsionis', @hash, 1, 0, 'RESEPSIONIS');
ELSE
    UPDATE dbo.Akun_Pengguna SET password_hash = @hash, aktif = 1, percobaan_gagal = 0, terkunci_sampai = NULL WHERE username = 'resepsionis';

DECLARE @pr_pasien UNIQUEIDENTIFIER = (SELECT TOP 1 peran_id FROM dbo.Peran WHERE kode = 'PASIEN');
DECLARE @pasien_demo UNIQUEIDENTIFIER = COALESCE(
    (SELECT TOP 1 pasien_id FROM dbo.Pasien WHERE nik = '1571010101010001'),
    (SELECT TOP 1 pasien_id FROM dbo.Pasien ORDER BY created_at DESC)
);
IF @pr_pasien IS NOT NULL AND @pasien_demo IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.Akun_Pengguna WHERE username = 'pasien_rs')
        INSERT INTO dbo.Akun_Pengguna (akun_id, pasien_id, peran_id, username, password_hash, aktif, percobaan_gagal)
        VALUES (NEWID(), @pasien_demo, @pr_pasien, 'pasien_rs', @hash, 1, 0);
    ELSE
        UPDATE dbo.Akun_Pengguna
           SET pasien_id = COALESCE(pasien_id, @pasien_demo),
               peran_id = @pr_pasien,
               password_hash = @hash,
               aktif = 1,
               percobaan_gagal = 0,
               terkunci_sampai = NULL
         WHERE username = 'pasien_rs';
END

-- 10. Layanan Medis Spesialis, IGD, Bedah, Lab, Radiologi & Ambulans + Tarif
DECLARE @admin_staf UNIQUEIDENTIFIER = COALESCE(
    (SELECT TOP 1 staf_id FROM dbo.Akun_Pengguna WHERE username IN ('admin', 'superadmin') AND staf_id IS NOT NULL),
    (SELECT TOP 1 staf_id FROM dbo.Staf)
);

MERGE dbo.Layanan_Medis AS target
USING (VALUES
    ('RS-POLI-PD',  @u_pd,  N'Konsultasi Spesialis Penyakit Dalam', 'POLIKLINIK', 'kunjungan', '89.03', 185000),
    ('RS-POLI-ANK', @u_ank, N'Konsultasi Spesialis Kesehatan Anak', 'POLIKLINIK', 'kunjungan', '89.03', 175000),
    ('RS-POLI-BDH', @u_bdh, N'Konsultasi Spesialis Bedah Umum',     'POLIKLINIK', 'kunjungan', '89.03', 200000),
    ('RS-POLI-JTG', @u_jtg, N'Konsultasi Spesialis Jantung & EKG',  'POLIKLINIK', 'kunjungan', '89.52', 250000),
    ('RS-POLI-SRF', @u_srf, N'Konsultasi Spesialis Saraf',          'POLIKLINIK', 'kunjungan', '89.13', 210000),
    ('RS-IGD-TRIASE',@u_igd,N'Penanganan Gawat Darurat & Observasi','IGD',        'kunjungan', '99.60', 160000),
    ('RS-OK-APND',  @u_ok,  N'Tindakan Bedah Appendektomi',         'OPERASI',    'tindakan',  '47.09', 8500000),
    ('RS-OK-HERN',  @u_ok,  N'Tindakan Bedah Herniorafi',           'OPERASI',    'tindakan',  '53.00', 7800000),
    ('RS-OK-DEBR',  @u_ok,  N'Debridement Luka Mayor',              'OPERASI',    'tindakan',  '86.22', 3500000),
    ('RS-LAB-DL',   @u_lab, N'Hematologi Darah Lengkap (CBC)',      'LAB',        'panel',     '90.59', 120000),
    ('RS-LAB-KIMIA',@u_lab, N'Panel Kimia Klinik Fungsi Ginjal/Hati','LAB',       'panel',     '90.59', 240000),
    ('RS-RAD-THX',  @u_rad, N'Rontgen Thorax Proyeksi PA',          'RADIOLOGI',  'eksposur',  '87.44', 180000),
    ('RS-RAD-USG',  @u_rad, N'USG Abdomen Lengkap',                 'RADIOLOGI',  'pemeriksaan','88.76',350000),
    ('RS-RAD-CT',   @u_rad, N'CT-Scan Kepala Non-Kontras',          'RADIOLOGI',  'pemeriksaan','87.03',1250000),
    ('RS-AMB-EVK',  @u_igd, N'Evakuasi Medis & Rujukan Ambulans',   'AMBULANS',   'perjalanan','99.99', 300000)
) AS src(kode, unit_id, nama, kategori, satuan, icd9, tarif)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (layanan_id, unit_id, kode, nama, kategori, satuan, kode_icd9, aktif)
    VALUES (NEWID(), src.unit_id, src.kode, src.nama, src.kategori, src.satuan, src.icd9, 1);

INSERT INTO dbo.Harga_Layanan (harga_layanan_id, layanan_id, penjamin_id, diubah_oleh, harga, berlaku_dari, alasan)
SELECT NEWID(), l.layanan_id, NULL, @admin_staf,
       CASE l.kode
            WHEN 'RS-POLI-PD' THEN 185000 WHEN 'RS-POLI-ANK' THEN 175000 WHEN 'RS-POLI-BDH' THEN 200000
            WHEN 'RS-POLI-JTG' THEN 250000 WHEN 'RS-POLI-SRF' THEN 210000 WHEN 'RS-IGD-TRIASE' THEN 160000
            WHEN 'RS-OK-APND' THEN 8500000 WHEN 'RS-OK-HERN' THEN 7800000 WHEN 'RS-OK-DEBR' THEN 3500000
            WHEN 'RS-LAB-DL' THEN 120000 WHEN 'RS-LAB-KIMIA' THEN 240000 WHEN 'RS-RAD-THX' THEN 180000
            WHEN 'RS-RAD-USG' THEN 350000 WHEN 'RS-RAD-CT' THEN 1250000 WHEN 'RS-AMB-EVK' THEN 300000
            ELSE 150000 END,
       '2026-01-01', N'Tarif standar FTSD Medical Center'
  FROM dbo.Layanan_Medis l
 WHERE l.kode LIKE 'RS-%'
   AND NOT EXISTS (SELECT 1 FROM dbo.Harga_Layanan h WHERE h.layanan_id = l.layanan_id);

-- 11. Parameter Laboratorium Patologi Klinik
DECLARE @lay_dl    UNIQUEIDENTIFIER = (SELECT TOP 1 layanan_id FROM dbo.Layanan_Medis WHERE kode = 'RS-LAB-DL');
DECLARE @lay_kimia UNIQUEIDENTIFIER = (SELECT TOP 1 layanan_id FROM dbo.Layanan_Medis WHERE kode = 'RS-LAB-KIMIA');

INSERT INTO dbo.Parameter_Lab (parameter_id, layanan_id, nama, satuan, nilai_rujukan_min, nilai_rujukan_maks)
SELECT NEWID(), v.lay_id, v.nama, v.satuan, v.vmin, v.vmax
  FROM (VALUES
    (@lay_dl,    N'Hemoglobin (Hb)',       'g/dL',     12.0,  16.5),
    (@lay_dl,    N'Leukosit (WBC)',        '10^3/uL',   4.0,  10.5),
    (@lay_dl,    N'Trombosit (PLT)',       '10^3/uL', 150.0, 450.0),
    (@lay_dl,    N'Hematokrit (Hct)',      '%',        36.0,  48.0),
    (@lay_kimia, N'Gula Darah Sewaktu',    'mg/dL',    70.0, 180.0),
    (@lay_kimia, N'Ureum Darah',           'mg/dL',    15.0,  43.0),
    (@lay_kimia, N'Kreatinin Serum',       'mg/dL',     0.6,   1.3),
    (@lay_kimia, N'SGOT (AST)',            'U/L',       5.0,  40.0),
    (@lay_kimia, N'SGPT (ALT)',            'U/L',       7.0,  45.0)
  ) v(lay_id, nama, satuan, vmin, vmax)
 WHERE v.lay_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.Parameter_Lab p WHERE p.layanan_id = v.lay_id AND p.nama = v.nama);

-- 12. Master Diagnosa ICD-10 Rumah Sakit
MERGE dbo.Diagnosa AS target
USING (VALUES
    ('I10',   N'Hipertensi Esensial Primer'),
    ('E11.9', N'Diabetes Melitus Tipe 2 Tanpa Komplikasi'),
    ('J18.9', N'Pneumonia Bakterial / Bronkopneumonia'),
    ('K35.8', N'Apendisitis Akut'),
    ('I20.9', N'Angina Pektoris / Sindrom Koroner'),
    ('G43.9', N'Migrain & Nyeri Kepala Vaskular'),
    ('A09',   N'Gastroenteritis Akut & Dehidrasi'),
    ('K29.7', N'Gastritis & Dispepsia Fungsional')
) AS src(kode_icd, nama)
ON target.kode_icd = src.kode_icd
WHEN NOT MATCHED THEN
    INSERT (diagnosa_id, kode_icd, nama) VALUES (NEWID(), src.kode_icd, src.nama);

-- 13. Paket Layanan MCU Rumah Sakit
MERGE dbo.Paket_Layanan AS target
USING (VALUES
    ('PKT-MCU-DASAR',   N'Medical Check-Up Eksekutif Dasar',         'MCU'),
    ('PKT-MCU-JANTUNG', N'Skrining Kardiovaskular & Metabolik',      'MCU'),
    ('PKT-BEDAH-1H',    N'Paket Bedah Elektif One-Day Care',         'TINDAKAN')
) AS src(kode, nama, jenis)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (paket_id, kode, nama, jenis, aktif) VALUES (NEWID(), src.kode, src.nama, src.jenis, 1);

-- 14. Gudang Farmasi RS, Aset Medis & Armada Ambulans
IF NOT EXISTS (SELECT 1 FROM dbo.Gudang WHERE nama = N'Depo Farmasi IGD & Rawat Inap')
    INSERT INTO dbo.Gudang (gudang_id, unit_id, nama, jenis)
    VALUES (NEWID(), @u_farm, N'Depo Farmasi IGD & Rawat Inap', 'DEPO');

MERGE dbo.Aset AS target
USING (VALUES
    ('AST-ICU-001', @rg_icu,  N'Ventilator Mekanik Draeger Evita V600', 'ALKES_KRITIS', '2025-02-10', 425000000, 'BAIK', 'OPERASIONAL'),
    ('AST-IGD-002', (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-IGD-01'), N'Defibrillator Bifasik Mindray BeneHeart', 'ALKES_KRITIS', '2025-04-18', 115000000, 'BAIK', 'OPERASIONAL'),
    ('AST-RAD-003', (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-RAD-01'), N'CT-Scan 64-Slice Siemens Somatom', 'DIAGNOSTIK', '2024-11-05', 3850000000, 'BAIK', 'OPERASIONAL'),
    ('AST-LAB-004', (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-LAB-01'), N'Sysmex XN-1000 Hematology Analyzer', 'DIAGNOSTIK', '2025-01-20', 680000000, 'BAIK', 'OPERASIONAL'),
    ('AST-OK-005',  (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-OK-01'),  N'Mesin Anestesi GE Carestation 620', 'BEDAH', '2025-03-12', 540000000, 'BAIK', 'OPERASIONAL')
) AS src(kode, ruangan_id, nama, kategori, tgl_perolehan, harga, kondisi, status)
ON target.kode = src.kode
WHEN NOT MATCHED THEN
    INSERT (aset_id, ruangan_id, kode, nama, kategori, tgl_perolehan, harga_perolehan, kondisi, status)
    VALUES (NEWID(), src.ruangan_id, src.kode, src.nama, src.kategori, src.tgl_perolehan, src.harga, src.kondisi, src.status);

MERGE dbo.Ambulans AS target
USING (VALUES
    ('AD 9118 XA', 'ADVANCE_LIFE_SUPPORT', 2025, 2, 'SIAP', '2027-06-15'),
    ('AD 9119 XB', 'TRANSPORT_MEDIS',      2024, 3, 'SIAP', '2027-03-20')
) AS src(plat, jenis, tahun, kapasitas, status, kir)
ON target.plat_nomor = src.plat
WHEN NOT MATCHED THEN
    INSERT (ambulans_id, aset_id, plat_nomor, jenis, tahun, kapasitas, status, tgl_kir_berikutnya)
    VALUES (NEWID(), NULL, src.plat, src.jenis, src.tahun, src.kapasitas, src.status, src.kir);

-- 15. Jadwal Praktik Poliklinik Spesialis (Hari Ini s/d +6 Hari ke Depan, Idempoten)
DECLARE @today DATE = CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00') AS DATE);

;WITH HariOffset AS (
    SELECT 0 AS d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
),
DokterPoli AS (
    SELECT
        (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-101') AS staf_id,
        @u_pd AS unit_id,
        (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-POLI-PD') AS ruangan_id,
        CAST('08:00:00' AS TIME) AS jam_mulai,
        CAST('12:00:00' AS TIME) AS jam_selesai,
        20 AS kuota
    UNION ALL
    SELECT
        (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-102'),
        @u_ank,
        (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-POLI-ANK'),
        CAST('09:00:00' AS TIME),
        CAST('13:00:00' AS TIME),
        18
    UNION ALL
    SELECT
        (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-103'),
        @u_bdh,
        (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-POLI-BDH'),
        CAST('13:00:00' AS TIME),
        CAST('16:30:00' AS TIME),
        15
    UNION ALL
    SELECT
        (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-104'),
        @u_jtg,
        (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-POLI-JTG'),
        CAST('08:30:00' AS TIME),
        CAST('12:00:00' AS TIME),
        15
    UNION ALL
    SELECT
        (SELECT TOP 1 staf_id FROM dbo.Staf WHERE nip = 'NIP-RS-105'),
        @u_srf,
        (SELECT TOP 1 ruangan_id FROM dbo.Ruangan WHERE kode = 'RG-POLI-SRF'),
        CAST('14:00:00' AS TIME),
        CAST('18:00:00' AS TIME),
        15
)
INSERT INTO dbo.Jadwal_Praktik (jadwal_id, staf_id, unit_id, ruangan_id, tanggal, jam_mulai, jam_selesai, kuota_maks, durasi_per_pasien, aktif)
SELECT NEWID(), dp.staf_id, dp.unit_id, dp.ruangan_id, DATEADD(DAY, h.d, @today), dp.jam_mulai, dp.jam_selesai, dp.kuota, 15, 1
  FROM DokterPoli dp
 CROSS JOIN HariOffset h
 WHERE dp.staf_id IS NOT NULL AND dp.unit_id IS NOT NULL AND dp.ruangan_id IS NOT NULL
   AND NOT EXISTS (
       SELECT 1 FROM dbo.Jadwal_Praktik j
        WHERE j.staf_id = dp.staf_id
          AND j.tanggal = DATEADD(DAY, h.d, @today)
          AND j.jam_mulai = dp.jam_mulai
   );

-- 16. Artikel Edukasi Kesehatan Rumah Sakit (tanpa testimoni fiktif)
IF NOT EXISTS (SELECT 1 FROM dbo.Konten_Publik WHERE judul = N'Panduan Triase IGD: Kapan Harus Segera ke Instalasi Gawat Darurat?')
    INSERT INTO dbo.Konten_Publik (konten_id, tipe, judul, isi, media_url, urutan, terbit, updated_at, dihapus)
    VALUES (
        NEWID(),
        'EDUKASI',
        N'Panduan Triase IGD: Kapan Harus Segera ke Instalasi Gawat Darurat?',
        N'Instalasi Gawat Darurat FTSD Medical Center beroperasi 24 jam dengan sistem triase lima prioritas klinis (P1 Resusitasi hingga P5 Non-Darurat) agar pasien dengan gangguan jalan napas, nyeri dada akut, penurunan kesadaran, atau defisit neurologis mendadak memperoleh penanganan medis segera.',
        '',
        10,
        1,
        SYSDATETIME(),
        0
    );

IF NOT EXISTS (SELECT 1 FROM dbo.Konten_Publik WHERE judul = N'Persiapan Puasa Sebelum Pemeriksaan Laboratorium Kimia Klinik')
    INSERT INTO dbo.Konten_Publik (konten_id, tipe, judul, isi, media_url, urutan, terbit, updated_at, dihapus)
    VALUES (
        NEWID(),
        'EDUKASI',
        N'Persiapan Puasa Sebelum Pemeriksaan Laboratorium Kimia Klinik',
        N'Untuk panel profil lipid dan glukosa puasa di Laboratorium Patologi Klinik, pasien dianjurkan berpuasa makan 8 hingga 10 jam sebelum pengambilan sampel darah vena namun tetap diperbolehkan minum air putih secukupnya.',
        '',
        11,
        1,
        SYSDATETIME(),
        0
    );

COMMIT;
GO

-- Indeks performa untuk query paginasi Kasir & Klaim Penjamin
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tagihan_Rincian_tagihan_id' AND object_id = OBJECT_ID('dbo.Tagihan_Rincian'))
    CREATE NONCLUSTERED INDEX IX_Tagihan_Rincian_tagihan_id ON dbo.Tagihan_Rincian(tagihan_id) INCLUDE (layanan_id, obat_id, qty, subtotal);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tagihan_kunjungan_status' AND object_id = OBJECT_ID('dbo.Tagihan'))
    CREATE NONCLUSTERED INDEX IX_Tagihan_kunjungan_status ON dbo.Tagihan(status, tgl_terbit DESC) INCLUDE (kunjungan_id, total_tagihan, total_dibayar);
GO

