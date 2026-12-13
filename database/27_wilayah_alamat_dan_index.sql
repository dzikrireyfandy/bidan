-- =====================================================================
-- 27_wilayah_alamat_dan_index.sql
-- Tabel referensi wilayah Indonesia (Provinsi, Kabupaten/Kota, Kecamatan, Kelurahan/Desa),
-- kolom alamat terstruktur pada Pasien & Staf (tetap mempertahankan kolom alamat lama),
-- serta index untuk pencarian, filter, sorting, dan server-side pagination.
-- =====================================================================
USE MiniWorldRS;
GO
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
GO

-- 1. Tabel Referensi Wilayah Indonesia
IF OBJECT_ID('dbo.Wilayah_Provinsi', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[Wilayah_Provinsi] (
        [province_id] VARCHAR(10) NOT NULL PRIMARY KEY,
        [nama] NVARCHAR(100) NOT NULL
    );
    CREATE INDEX [IX_Wilayah_Provinsi_nama] ON dbo.[Wilayah_Provinsi] ([nama]);
END
GO

IF OBJECT_ID('dbo.Wilayah_Kabupaten', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[Wilayah_Kabupaten] (
        [regency_id] VARCHAR(10) NOT NULL PRIMARY KEY,
        [province_id] VARCHAR(10) NOT NULL,
        [nama] NVARCHAR(120) NOT NULL,
        CONSTRAINT [FK_Wilayah_Kabupaten_Provinsi] FOREIGN KEY ([province_id]) REFERENCES dbo.[Wilayah_Provinsi]([province_id])
    );
    CREATE INDEX [IX_Wilayah_Kabupaten_province] ON dbo.[Wilayah_Kabupaten] ([province_id], [nama]);
END
GO

IF OBJECT_ID('dbo.Wilayah_Kecamatan', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[Wilayah_Kecamatan] (
        [district_id] VARCHAR(10) NOT NULL PRIMARY KEY,
        [regency_id] VARCHAR(10) NOT NULL,
        [nama] NVARCHAR(120) NOT NULL,
        CONSTRAINT [FK_Wilayah_Kecamatan_Kabupaten] FOREIGN KEY ([regency_id]) REFERENCES dbo.[Wilayah_Kabupaten]([regency_id])
    );
    CREATE INDEX [IX_Wilayah_Kecamatan_regency] ON dbo.[Wilayah_Kecamatan] ([regency_id], [nama]);
END
GO

IF OBJECT_ID('dbo.Wilayah_Kelurahan', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[Wilayah_Kelurahan] (
        [village_id] VARCHAR(15) NOT NULL PRIMARY KEY,
        [district_id] VARCHAR(10) NOT NULL,
        [nama] NVARCHAR(120) NOT NULL,
        CONSTRAINT [FK_Wilayah_Kelurahan_Kecamatan] FOREIGN KEY ([district_id]) REFERENCES dbo.[Wilayah_Kecamatan]([district_id])
    );
    CREATE INDEX [IX_Wilayah_Kelurahan_district] ON dbo.[Wilayah_Kelurahan] ([district_id], [nama]);
END
GO

-- 2. Kolom Alamat Terstruktur pada Pasien (kompatibel dengan kolom alamat lama)
ALTER TABLE dbo.[Pasien] ALTER COLUMN [alamat] NVARCHAR(500) NULL;
ALTER TABLE dbo.[Staf] ALTER COLUMN [alamat] NVARCHAR(500) NULL;
GO

IF COL_LENGTH('dbo.Pasien', 'province_id') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [province_id] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Pasien', 'regency_id') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [regency_id] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Pasien', 'district_id') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [district_id] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Pasien', 'village_id') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [village_id] VARCHAR(15) NULL;
IF COL_LENGTH('dbo.Pasien', 'street_address') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [street_address] NVARCHAR(200) NULL;
IF COL_LENGTH('dbo.Pasien', 'house_number') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [house_number] NVARCHAR(30) NULL;
IF COL_LENGTH('dbo.Pasien', 'rt') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [rt] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Pasien', 'rw') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [rw] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Pasien', 'postal_code') IS NULL
    ALTER TABLE dbo.[Pasien] ADD [postal_code] VARCHAR(10) NULL;
GO

IF OBJECT_ID('dbo.FK_Pasien_Province', 'F') IS NULL
    ALTER TABLE dbo.[Pasien] ADD CONSTRAINT [FK_Pasien_Province] FOREIGN KEY ([province_id]) REFERENCES dbo.[Wilayah_Provinsi]([province_id]);
IF OBJECT_ID('dbo.FK_Pasien_Regency', 'F') IS NULL
    ALTER TABLE dbo.[Pasien] ADD CONSTRAINT [FK_Pasien_Regency] FOREIGN KEY ([regency_id]) REFERENCES dbo.[Wilayah_Kabupaten]([regency_id]);
IF OBJECT_ID('dbo.FK_Pasien_District', 'F') IS NULL
    ALTER TABLE dbo.[Pasien] ADD CONSTRAINT [FK_Pasien_District] FOREIGN KEY ([district_id]) REFERENCES dbo.[Wilayah_Kecamatan]([district_id]);
IF OBJECT_ID('dbo.FK_Pasien_Village', 'F') IS NULL
    ALTER TABLE dbo.[Pasien] ADD CONSTRAINT [FK_Pasien_Village] FOREIGN KEY ([village_id]) REFERENCES dbo.[Wilayah_Kelurahan]([village_id]);
GO

-- 3. Kolom Alamat Terstruktur pada Staf (kompatibel dengan kolom alamat lama)
IF COL_LENGTH('dbo.Staf', 'province_id') IS NULL
    ALTER TABLE dbo.[Staf] ADD [province_id] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Staf', 'regency_id') IS NULL
    ALTER TABLE dbo.[Staf] ADD [regency_id] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Staf', 'district_id') IS NULL
    ALTER TABLE dbo.[Staf] ADD [district_id] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Staf', 'village_id') IS NULL
    ALTER TABLE dbo.[Staf] ADD [village_id] VARCHAR(15) NULL;
IF COL_LENGTH('dbo.Staf', 'street_address') IS NULL
    ALTER TABLE dbo.[Staf] ADD [street_address] NVARCHAR(200) NULL;
IF COL_LENGTH('dbo.Staf', 'house_number') IS NULL
    ALTER TABLE dbo.[Staf] ADD [house_number] NVARCHAR(30) NULL;
IF COL_LENGTH('dbo.Staf', 'rt') IS NULL
    ALTER TABLE dbo.[Staf] ADD [rt] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Staf', 'rw') IS NULL
    ALTER TABLE dbo.[Staf] ADD [rw] VARCHAR(10) NULL;
IF COL_LENGTH('dbo.Staf', 'postal_code') IS NULL
    ALTER TABLE dbo.[Staf] ADD [postal_code] VARCHAR(10) NULL;
GO

IF OBJECT_ID('dbo.FK_Staf_Province', 'F') IS NULL
    ALTER TABLE dbo.[Staf] ADD CONSTRAINT [FK_Staf_Province] FOREIGN KEY ([province_id]) REFERENCES dbo.[Wilayah_Provinsi]([province_id]);
IF OBJECT_ID('dbo.FK_Staf_Regency', 'F') IS NULL
    ALTER TABLE dbo.[Staf] ADD CONSTRAINT [FK_Staf_Regency] FOREIGN KEY ([regency_id]) REFERENCES dbo.[Wilayah_Kabupaten]([regency_id]);
IF OBJECT_ID('dbo.FK_Staf_District', 'F') IS NULL
    ALTER TABLE dbo.[Staf] ADD CONSTRAINT [FK_Staf_District] FOREIGN KEY ([district_id]) REFERENCES dbo.[Wilayah_Kecamatan]([district_id]);
IF OBJECT_ID('dbo.FK_Staf_Village', 'F') IS NULL
    ALTER TABLE dbo.[Staf] ADD CONSTRAINT [FK_Staf_Village] FOREIGN KEY ([village_id]) REFERENCES dbo.[Wilayah_Kelurahan]([village_id]);
GO

-- 4. Index pendukung server-side pagination, pencarian, filter & sorting
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Pasien_nama' AND object_id = OBJECT_ID('dbo.Pasien'))
    CREATE INDEX [IX_Pasien_nama] ON dbo.[Pasien] ([nama]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Staf_nama_aktif' AND object_id = OBJECT_ID('dbo.Staf'))
    CREATE INDEX [IX_Staf_nama_aktif] ON dbo.[Staf] ([aktif], [nama]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Audit_Log_aksi_waktu' AND object_id = OBJECT_ID('dbo.Audit_Log'))
    CREATE INDEX [IX_Audit_Log_aksi_waktu] ON dbo.[Audit_Log] ([aksi], [waktu] DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tagihan_status_tgl' AND object_id = OBJECT_ID('dbo.Tagihan'))
    CREATE INDEX [IX_Tagihan_status_tgl] ON dbo.[Tagihan] ([status], [tgl_terbit] DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Kunjungan_tgl_masuk' AND object_id = OBJECT_ID('dbo.Kunjungan'))
    CREATE INDEX [IX_Kunjungan_tgl_masuk] ON dbo.[Kunjungan] ([tgl_masuk] DESC, [status]);
GO
