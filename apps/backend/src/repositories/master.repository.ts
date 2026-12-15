import db from '../db/pool';

export interface MasterConfig {
  table: string;
  pk: string;
  columns: readonly string[];
  orderBy?: string;
}

export class MasterRepository {
  constructor(private readonly config: MasterConfig) {}

  private validateColumn(column: string): string {
    if (!this.config.columns.includes(column)) {
      throw new Error(`Kolom tidak valid: ${column}`);
    }
    return column;
  }

  async list(limit: number, offset: number): Promise<Record<string, unknown>[]> {
    const order = this.validateColumn(this.config.orderBy ?? this.config.pk);
    const result = await db.query<Record<string, unknown>>(
      `SELECT * FROM ${this.config.table} ORDER BY ${order} OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      { offset, limit }
    );
    return result.recordset;
  }

  async listPaged(
    limit: number,
    offset: number,
    search?: string | null
  ): Promise<{ rows: Record<string, unknown>[]; total: number }> {
    const order = this.validateColumn(this.config.orderBy ?? this.config.pk);
    const term = search?.trim() ? `%${search.trim()}%` : null;

    if (this.config.table === '[Staf]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Staf] s
           LEFT JOIN [Profesi] pr ON pr.profesi_id = s.profesi_id
           LEFT JOIN [Unit_Pelayanan] up ON up.unit_id = s.unit_id
          WHERE @term IS NULL OR s.nama LIKE @term OR s.nip LIKE @term OR s.jabatan LIKE @term OR s.alamat LIKE @term OR pr.nama LIKE @term OR up.nama LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT s.*,
                CONVERT(VARCHAR(10), s.tgl_lahir, 23) AS tgl_lahir,
                CONVERT(VARCHAR(10), s.tgl_masuk, 23) AS tgl_masuk,
                pr.nama AS profesi_nama,
                pr.kode AS profesi_kode,
                pr.kategori AS profesi_kategori,
                up.nama AS unit_nama,
                sm.spesialisasi_id,
                sm.no_str,
                sm.no_sip,
                sp.nama AS spesialisasi_nama,
                wp.nama AS province_name,
                wr.nama AS regency_name,
                wd.nama AS district_name,
                wv.nama AS village_name,
                ak.username AS akun_username,
                ak.peran_kode AS akun_peran,
                ak.sub_peran AS akun_sub_peran
           FROM [Staf] s
           LEFT JOIN [Profesi] pr ON pr.profesi_id = s.profesi_id
           LEFT JOIN [Unit_Pelayanan] up ON up.unit_id = s.unit_id
           LEFT JOIN [Staf_Medis] sm ON sm.staf_id = s.staf_id
           LEFT JOIN [Spesialisasi] sp ON sp.spesialisasi_id = sm.spesialisasi_id
           LEFT JOIN dbo.[Wilayah_Provinsi] wp ON wp.province_id = s.province_id
           LEFT JOIN dbo.[Wilayah_Kabupaten] wr ON wr.regency_id = s.regency_id
           LEFT JOIN dbo.[Wilayah_Kecamatan] wd ON wd.district_id = s.district_id
           LEFT JOIN dbo.[Wilayah_Kelurahan] wv ON wv.village_id = s.village_id
           OUTER APPLY (
             SELECT TOP 1 a.username, p.kode AS peran_kode, a.sub_peran
               FROM [Akun_Pengguna] a
               LEFT JOIN [Peran] p ON p.peran_id = a.peran_id
              WHERE a.staf_id = s.staf_id
              ORDER BY a.aktif DESC
           ) ak
          WHERE @term IS NULL OR s.nama LIKE @term OR s.nip LIKE @term OR s.jabatan LIKE @term OR s.alamat LIKE @term OR pr.nama LIKE @term OR up.nama LIKE @term
          ORDER BY s.aktif DESC, s.${order} ASC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    if (this.config.table === '[Unit_Pelayanan]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Unit_Pelayanan] u
          WHERE @term IS NULL OR u.nama LIKE @term OR u.kode LIKE @term OR u.jenis LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT u.*,
                (SELECT COUNT(*) FROM [Staf] st WHERE st.unit_id = u.unit_id AND st.aktif = 1) AS jumlah_staf,
                (SELECT COUNT(*) FROM [Layanan_Medis] lm WHERE lm.unit_id = u.unit_id AND lm.aktif = 1) AS jumlah_layanan,
                (SELECT COUNT(*) FROM [Ruangan] rg WHERE rg.unit_id = u.unit_id) AS jumlah_ruangan
           FROM [Unit_Pelayanan] u
          WHERE @term IS NULL OR u.nama LIKE @term OR u.kode LIKE @term OR u.jenis LIKE @term
          ORDER BY u.aktif DESC, u.nama ASC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    if (this.config.table === '[Layanan_Medis]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Layanan_Medis] l
           LEFT JOIN [Unit_Pelayanan] up ON up.unit_id = l.unit_id
          WHERE @term IS NULL OR l.nama LIKE @term OR l.kode LIKE @term OR l.kategori LIKE @term OR up.nama LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT l.*,
                up.nama AS unit_nama,
                up.kode AS unit_kode,
                ISNULL(hl.harga, 0) AS harga
           FROM [Layanan_Medis] l
           LEFT JOIN [Unit_Pelayanan] up ON up.unit_id = l.unit_id
           OUTER APPLY (
             SELECT TOP 1 harga
               FROM [Harga_Layanan] h
              WHERE h.layanan_id = l.layanan_id
                AND (h.berlaku_sampai IS NULL OR h.berlaku_sampai >= CAST(SYSDATETIME() AS DATE))
              ORDER BY h.berlaku_dari DESC
           ) hl
          WHERE @term IS NULL OR l.nama LIKE @term OR l.kode LIKE @term OR l.kategori LIKE @term OR up.nama LIKE @term
          ORDER BY l.aktif DESC, l.nama ASC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    if (this.config.table === '[Aset]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Aset] a
          WHERE @term IS NULL OR a.nama LIKE @term OR a.kode LIKE @term OR a.kategori LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT a.*, CONVERT(VARCHAR(10), a.tgl_perolehan, 23) AS tgl_perolehan_iso, r.nama AS nama_ruangan
           FROM [Aset] a
           LEFT JOIN [Ruangan] r ON r.ruangan_id = a.ruangan_id
          WHERE @term IS NULL OR a.nama LIKE @term OR a.kode LIKE @term OR a.kategori LIKE @term
          ORDER BY a.nama ASC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    if (this.config.table === '[Klaim_Penjamin]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Klaim_Penjamin] kp
           LEFT JOIN [Tagihan] t ON t.tagihan_id = kp.tagihan_id
           LEFT JOIN [Kunjungan] k ON k.kunjungan_id = t.kunjungan_id
           LEFT JOIN [Pasien] p ON p.pasien_id = k.pasien_id
          WHERE @term IS NULL OR kp.no_sep LIKE @term OR kp.kode_grup_tarif LIKE @term OR p.nama LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT kp.*,
                CONVERT(VARCHAR(10), kp.tgl_ajuan, 23) AS tgl_ajuan_iso,
                CONVERT(VARCHAR(10), kp.tgl_dibayar, 23) AS tgl_dibayar_iso,
                pj.nama AS nama_penjamin,
                p.nama AS nama_pasien,
                p.no_rm,
                t.total_tagihan
           FROM [Klaim_Penjamin] kp
           LEFT JOIN [Penjamin] pj ON pj.penjamin_id = kp.penjamin_id
           LEFT JOIN [Tagihan] t ON t.tagihan_id = kp.tagihan_id
           LEFT JOIN [Kunjungan] k ON k.kunjungan_id = t.kunjungan_id
           LEFT JOIN [Pasien] p ON p.pasien_id = k.pasien_id
          WHERE @term IS NULL OR kp.no_sep LIKE @term OR kp.kode_grup_tarif LIKE @term OR p.nama LIKE @term
          ORDER BY kp.tgl_ajuan DESC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    if (this.config.table === '[Laporan_Insiden]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Laporan_Insiden] li
          WHERE @term IS NULL OR li.jenis LIKE @term OR li.deskripsi LIKE @term OR li.status LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT li.*,
                CONVERT(VARCHAR(10), li.tgl, 23) AS tgl_iso,
                u.nama AS nama_unit,
                s.nama AS nama_pelapor
           FROM [Laporan_Insiden] li
           LEFT JOIN [Unit_Pelayanan] u ON u.unit_id = li.unit_id
           LEFT JOIN [Staf] s ON s.staf_id = li.pelapor_staf_id
          WHERE @term IS NULL OR li.jenis LIKE @term OR li.deskripsi LIKE @term OR li.status LIKE @term
          ORDER BY li.tgl DESC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    if (this.config.table === '[Pemulasaran_Jenazah]') {
      const countRes = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM [Pemulasaran_Jenazah] pj
           LEFT JOIN [Pasien] p ON p.pasien_id = pj.pasien_id
          WHERE @term IS NULL OR p.nama LIKE @term OR pj.penerima LIKE @term OR pj.penyebab LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT pj.*,
                p.nama AS nama_pasien,
                p.no_rm,
                r.nama AS nama_ruangan,
                s.nama AS nama_staf
           FROM [Pemulasaran_Jenazah] pj
           LEFT JOIN [Pasien] p ON p.pasien_id = pj.pasien_id
           LEFT JOIN [Ruangan] r ON r.ruangan_id = pj.ruangan_id
           LEFT JOIN [Staf] s ON s.staf_id = pj.staf_id
          WHERE @term IS NULL OR p.nama LIKE @term OR pj.penerima LIKE @term OR pj.penyebab LIKE @term
          ORDER BY pj.waktu_meninggal DESC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit, term }
      );
      return { rows: result.recordset, total };
    }

    const searchableCols = ['nama', 'kode', 'kategori'].filter((c) => this.config.columns.includes(c));
    const whereClause =
      term && searchableCols.length > 0
        ? `WHERE (${searchableCols.map((c) => `${c} LIKE @term`).join(' OR ')})`
        : '';

    const countRes = await db.query<{ total: number }>(
      `SELECT COUNT(*) AS total FROM ${this.config.table} ${whereClause}`,
      { term }
    );
    const total = Number(countRes.recordset[0]?.total ?? 0);
    const result = await db.query<Record<string, unknown>>(
      `SELECT * FROM ${this.config.table} ${whereClause} ORDER BY ${order} OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      { offset, limit, term }
    );
    return { rows: result.recordset, total };
  }

  async findById(id: string): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP 1 * FROM ${this.config.table} WHERE ${this.config.pk} = @id`,
      { id }
    );
    return result.recordset[0];
  }

  async create(values: Record<string, unknown>): Promise<Record<string, unknown> | undefined> {
    const rowValues: Record<string, unknown> = { ...values };
    if (this.config.table === '[Unit_Pelayanan]') {
      if (!rowValues.rumah_sakit_id) {
        const rsId = await this.findDefaultRumahSakitId();
        if (rsId) rowValues.rumah_sakit_id = rsId;
      }
      if (!rowValues.jenis) rowValues.jenis = 'POLI';
      if (rowValues.aktif === undefined) rowValues.aktif = true;
    }
    const keys = Object.keys(rowValues).map((key) => this.validateColumn(key));
    const columns = keys.join(', ');
    const params = keys.map((key) => `@${key}`).join(', ');
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO ${this.config.table} (${columns}) OUTPUT INSERTED.* VALUES (${params})`,
      rowValues
    );
    return result?.recordset?.[0];
  }

  async update(id: string, values: Record<string, unknown>): Promise<Record<string, unknown> | undefined> {
    const keys = Object.keys(values).map((key) => this.validateColumn(key));
    const assignments = keys.map((key) => `${key} = @${key}`).join(', ');
    const result = await db.query<Record<string, unknown>>(
      `UPDATE ${this.config.table} SET ${assignments} OUTPUT INSERTED.* WHERE ${this.config.pk} = @id`,
      { ...values, id }
    );
    return result?.recordset?.[0];
  }

  async findDefaultUnitId(): Promise<string | null> {
    const res = await db.query<{ unit_id: string }>(
      `SELECT TOP 1 unit_id FROM [Unit_Pelayanan] WHERE aktif = 1 ORDER BY nama ASC`
    );
    return res.recordset[0]?.unit_id ?? null;
  }

  async findLayananByNameInsensitive(nama: string, excludeId?: string): Promise<Record<string, unknown> | undefined> {
    const res = await db.query<Record<string, unknown>>(
      `SELECT TOP 1 layanan_id, nama, aktif
         FROM [Layanan_Medis]
        WHERE LOWER(LTRIM(RTRIM(nama))) = LOWER(LTRIM(RTRIM(@nama)))
          AND (@excludeId IS NULL OR layanan_id <> @excludeId)`,
      { nama, excludeId: excludeId ?? null }
    );
    return res.recordset[0];
  }

  async deleteLayananSmart(
    layananId: string
  ): Promise<{ mode: 'DELETED' | 'DEACTIVATED'; row: Record<string, unknown>; message: string } | null> {
    const existing = await db.query<Record<string, unknown>>(
      `SELECT TOP 1 * FROM [Layanan_Medis] WHERE layanan_id = @id`,
      { id: layananId }
    );
    const existingRow = existing.recordset[0];
    if (!existingRow) {
      return null;
    }

    const usage = await db.query<{ cnt: number }>(
      `SELECT (
          (SELECT COUNT(*) FROM [Reservasi] WHERE layanan_id = @id) +
          (SELECT COUNT(*) FROM [Tindakan_Kunjungan] WHERE layanan_id = @id) +
          (SELECT COUNT(*) FROM [Tagihan_Rincian] WHERE layanan_id = @id)
        ) AS cnt`,
      { id: layananId }
    );

    let usedCount = Number(usage.recordset[0]?.cnt ?? 0);
    if (usedCount === 0) {
      const hasPaketItem = await db.query<{ exists_flag: number }>(
        `SELECT CASE WHEN OBJECT_ID('dbo.Paket_Isi', 'U') IS NOT NULL THEN 1 ELSE 0 END AS exists_flag`
      );
      if (hasPaketItem.recordset[0]?.exists_flag === 1) {
        const paketUsage = await db.query<{ cnt: number }>(
          `SELECT COUNT(*) AS cnt FROM [Paket_Isi] WHERE layanan_id = @id`,
          { id: layananId }
        );
        usedCount += Number(paketUsage.recordset[0]?.cnt ?? 0);
      }
    }
    if (usedCount > 0) {
      const updated = await db.query<Record<string, unknown>>(
        `UPDATE [Layanan_Medis] SET aktif = 0 OUTPUT INSERTED.* WHERE layanan_id = @id`,
        { id: layananId }
      );
      return {
        mode: 'DEACTIVATED',
        row: updated.recordset[0] ?? existingRow,
        message: 'Layanan sudah pernah digunakan pada transaksi sehingga dinonaktifkan agar riwayat dan tagihan lama tetap terjaga.'
      };
    }

    return db.transaction(async (tx) => {
      await db.queryInTx(tx, `DELETE FROM [Harga_Layanan] WHERE layanan_id = @id`, { id: layananId });
      const deleted = await db.queryInTx<Record<string, unknown>>(
        tx,
        `DELETE FROM [Layanan_Medis] OUTPUT DELETED.* WHERE layanan_id = @id`,
        { id: layananId }
      );
      return {
        mode: 'DELETED',
        row: deleted.recordset[0] ?? existingRow,
        message: 'Layanan berhasil dihapus permanen.'
      };
    });
  }

  async findDefaultRumahSakitId(): Promise<string | null> {
    const res = await db.query<{ rumah_sakit_id: string }>(
      `SELECT TOP 1 rumah_sakit_id FROM [Rumah_Sakit] ORDER BY kode_rs ASC`
    );
    return res?.recordset?.[0]?.rumah_sakit_id ?? null;
  }

  async findUnitConflict(kode?: string | null, nama?: string | null, excludeId?: string): Promise<string | null> {
    if (kode) {
      const kRes = await db.query<{ unit_id: string }>(
        `SELECT TOP 1 unit_id
           FROM [Unit_Pelayanan]
          WHERE LOWER(LTRIM(RTRIM(kode))) = LOWER(LTRIM(RTRIM(@kode)))
            AND (@excludeId IS NULL OR unit_id <> @excludeId)`,
        { kode, excludeId: excludeId ?? null }
      );
      if (kRes?.recordset?.[0]) {
        return `Kode unit/poli "${kode.trim()}" sudah digunakan.`;
      }
    }
    if (nama) {
      const nRes = await db.query<{ unit_id: string }>(
        `SELECT TOP 1 unit_id
           FROM [Unit_Pelayanan]
          WHERE LOWER(LTRIM(RTRIM(nama))) = LOWER(LTRIM(RTRIM(@nama)))
            AND (@excludeId IS NULL OR unit_id <> @excludeId)`,
        { nama, excludeId: excludeId ?? null }
      );
      if (nRes?.recordset?.[0]) {
        return `Nama unit/poli "${nama.trim()}" sudah terdaftar.`;
      }
    }
    return null;
  }

  async deleteUnitSmart(
    unitId: string
  ): Promise<{ mode: 'DELETED' | 'DEACTIVATED'; row: Record<string, unknown>; message: string } | null> {
    const existing = await db.query<Record<string, unknown>>(
      `SELECT TOP 1 * FROM [Unit_Pelayanan] WHERE unit_id = @id`,
      { id: unitId }
    );
    const existingRow = existing.recordset[0];
    if (!existingRow) return null;

    const usage = await db.query<{ cnt: number }>(
      `SELECT (
          (SELECT COUNT(*) FROM [Staf] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Ruangan] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Layanan_Medis] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Jadwal_Praktik] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Kunjungan] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Laporan_Insiden] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Gudang] WHERE unit_id = @id) +
          (SELECT COUNT(*) FROM [Unit_Pelayanan] WHERE induk_unit_id = @id)
        ) AS cnt`,
      { id: unitId }
    );

    const deactivate = async (): Promise<{ mode: 'DEACTIVATED'; row: Record<string, unknown>; message: string }> => {
      const updated = await db.query<Record<string, unknown>>(
        `UPDATE [Unit_Pelayanan] SET aktif = 0 OUTPUT INSERTED.* WHERE unit_id = @id`,
        { id: unitId }
      );
      return {
        mode: 'DEACTIVATED',
        row: updated.recordset[0] ?? existingRow,
        message:
          'Poli/Unit Pelayanan sudah terhubung dengan staf, ruangan, layanan, jadwal, atau kunjungan sehingga dinonaktifkan agar riwayat tetap terjaga.'
      };
    };

    if (Number(usage.recordset[0]?.cnt ?? 0) > 0) {
      return deactivate();
    }

    try {
      const deleted = await db.query<Record<string, unknown>>(
        `DELETE FROM [Unit_Pelayanan] OUTPUT DELETED.* WHERE unit_id = @id`,
        { id: unitId }
      );
      return {
        mode: 'DELETED',
        row: deleted.recordset[0] ?? existingRow,
        message: 'Poli/Unit Pelayanan berhasil dihapus permanen.'
      };
    } catch {
      return deactivate();
    }
  }

  async findStafByNip(nip: string, excludeId?: string): Promise<Record<string, unknown> | undefined> {
    const res = await db.query<Record<string, unknown>>(
      `SELECT TOP 1 staf_id, nip, nama
         FROM [Staf]
        WHERE LOWER(LTRIM(RTRIM(nip))) = LOWER(LTRIM(RTRIM(@nip)))
          AND (@excludeId IS NULL OR staf_id <> @excludeId)`,
      { nip, excludeId: excludeId ?? null }
    );
    return res.recordset[0];
  }

  async upsertStafMedis(
    stafId: string,
    data: { spesialisasi_id?: string | null; no_str?: string; no_sip?: string }
  ): Promise<void> {
    const existing = await db.query<{ staf_id: string }>(
      `SELECT TOP 1 staf_id FROM [Staf_Medis] WHERE staf_id = @stafId`,
      { stafId }
    );
    if (existing.recordset[0]) {
      const updates: string[] = [];
      const params: Record<string, unknown> = { stafId };
      if (data.spesialisasi_id !== undefined) {
        updates.push('spesialisasi_id = @spesialisasi_id');
        params.spesialisasi_id = data.spesialisasi_id || null;
      }
      if (data.no_str !== undefined && data.no_str.trim()) {
        updates.push('no_str = @no_str');
        params.no_str = data.no_str.trim();
      }
      if (data.no_sip !== undefined && data.no_sip.trim()) {
        updates.push('no_sip = @no_sip');
        params.no_sip = data.no_sip.trim();
      }
      if (updates.length > 0) {
        await db.query(`UPDATE [Staf_Medis] SET ${updates.join(', ')} WHERE staf_id = @stafId`, params);
      }
      return;
    }

    if (!data.spesialisasi_id && !data.no_str?.trim() && !data.no_sip?.trim()) {
      return;
    }

    await db.query(
      `INSERT INTO [Staf_Medis] (staf_id, no_str, masa_berlaku_str, no_sip, spesialisasi_id)
       VALUES (@stafId, @no_str, DATEADD(YEAR, 5, CAST(SYSDATETIME() AS DATE)), @no_sip, @spesialisasi_id)`,
      {
        stafId,
        no_str: data.no_str?.trim() || `STR-${Date.now().toString().slice(-6)}`,
        no_sip: data.no_sip?.trim() || '-',
        spesialisasi_id: data.spesialisasi_id || null
      }
    );
  }

  async deleteStafSmart(
    stafId: string
  ): Promise<{ mode: 'DELETED' | 'DEACTIVATED'; row: Record<string, unknown>; message: string } | null> {
    const existing = await db.query<Record<string, unknown>>(
      `SELECT TOP 1 * FROM [Staf] WHERE staf_id = @id`,
      { id: stafId }
    );
    const existingRow = existing.recordset[0];
    if (!existingRow) return null;

    const usage = await db.query<{ cnt: number }>(
      `SELECT (
          (SELECT COUNT(*) FROM [Kunjungan] WHERE dpjp_staf_id = @id) +
          (SELECT COUNT(*) FROM [Jadwal_Praktik] WHERE staf_id = @id) +
          (SELECT COUNT(*) FROM [Unit_Pelayanan] WHERE kepala_staf_id = @id) +
          (SELECT COUNT(*) FROM [Pemeriksaan] WHERE staf_id = @id) +
          (SELECT COUNT(*) FROM [Resep] WHERE staf_id = @id) +
          (SELECT COUNT(*) FROM [Order_Penunjang] WHERE staf_pemesan_id = @id) +
          (SELECT COUNT(*) FROM [Laporan_Insiden] WHERE pelapor_staf_id = @id) +
          (SELECT COUNT(*) FROM [Akun_Pengguna] WHERE staf_id = @id)
        ) AS cnt`,
      { id: stafId }
    );

    const deactivate = async (): Promise<{ mode: 'DEACTIVATED'; row: Record<string, unknown>; message: string }> =>
      db.transaction(async (tx) => {
        await db.queryInTx(tx, `UPDATE [Akun_Pengguna] SET aktif = 0 WHERE staf_id = @id`, { id: stafId });
        const updated = await db.queryInTx<Record<string, unknown>>(
          tx,
          `UPDATE [Staf] SET aktif = 0 OUTPUT INSERTED.* WHERE staf_id = @id`,
          { id: stafId }
        );
        return {
          mode: 'DEACTIVATED',
          row: updated.recordset[0] ?? existingRow,
          message:
            'Tenaga medis/pegawai memiliki riwayat jadwal, rekam medis, atau akun SIMRS sehingga dinonaktifkan agar jejak audit dan rekam medis tetap terjaga.'
        };
      });

    if (Number(usage.recordset[0]?.cnt ?? 0) > 0) {
      return deactivate();
    }

    try {
      return await db.transaction(async (tx) => {
        await db.queryInTx(tx, `DELETE FROM [Staf_Medis] WHERE staf_id = @id`, { id: stafId });
        const deleted = await db.queryInTx<Record<string, unknown>>(
          tx,
          `DELETE FROM [Staf] OUTPUT DELETED.* WHERE staf_id = @id`,
          { id: stafId }
        );
        return {
          mode: 'DELETED',
          row: deleted.recordset[0] ?? existingRow,
          message: 'Data tenaga medis/pegawai berhasil dihapus permanen.'
        };
      });
    } catch {
      return deactivate();
    }
  }

  async recordAudit(
    akunId: string | null | undefined,
    userRef: string,
    aksi: string,
    tabel: string,
    idBaris: string,
    keterangan: string
  ): Promise<void> {
    await db.query(
      `INSERT INTO [Audit_Log] ([akun_id], [aksi], [tabel], [id_baris], [nilai_lama], [nilai_baru], [ip_address], [waktu], [user_ref], [keterangan])
       VALUES (@akunId, @aksi, @tabel, @idBaris, N'[]', N'[]',
               COALESCE(CONVERT(VARCHAR(45), CONNECTIONPROPERTY('client_net_address')), ''), SYSDATETIME(), @userRef, @ket)`,
      { akunId: akunId ?? null, aksi, tabel, idBaris, userRef, ket: keterangan }
    );
  }
}

export default MasterRepository;
