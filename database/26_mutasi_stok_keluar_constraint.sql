-- =====================================================================
-- 26_mutasi_stok_keluar_constraint.sql
-- Memperbarui CHECK constraint CK_Mutasi_jenis pada dbo.[Mutasi_Stok]
-- agar mengizinkan nilai 'KELUAR' untuk penyerahan obat resep PMB
-- dan pencatatan mutasi stok keluar.
-- =====================================================================
USE [MiniWorldRS];
GO

IF EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE parent_object_id = OBJECT_ID('dbo.Mutasi_Stok')
    AND name = 'CK_Mutasi_jenis'
)
BEGIN
  ALTER TABLE dbo.[Mutasi_Stok] DROP CONSTRAINT [CK_Mutasi_jenis];
END;
GO

ALTER TABLE dbo.[Mutasi_Stok]
  ADD CONSTRAINT [CK_Mutasi_jenis]
  CHECK ([jenis] IN ('MASUK', 'KELUAR', 'PAKAI', 'KOREKSI', 'KEDALUWARSA', 'TRANSFER'));
GO
