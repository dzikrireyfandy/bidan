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
          WHERE @term IS NULL OR s.nama LIKE @term OR s.nip LIKE @term OR s.jabatan LIKE @term OR s.alamat LIKE @term`,
        { term }
      );
      const total = Number(countRes.recordset[0]?.total ?? 0);
      const result = await db.query<Record<string, unknown>>(
        `SELECT s.*,
                CONVERT(VARCHAR(10), s.tgl_lahir, 23) AS tgl_lahir,
                CONVERT(VARCHAR(10), s.tgl_masuk, 23) AS tgl_masuk,
                pr.nama AS profesi_nama,
                up.nama AS unit_nama,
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
          WHERE @term IS NULL OR s.nama LIKE @term OR s.nip LIKE @term OR s.jabatan LIKE @term OR s.alamat LIKE @term
          ORDER BY s.${order} ASC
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
    const keys = Object.keys(values).map((key) => this.validateColumn(key));
    const columns = keys.join(', ');
    const params = keys.map((key) => `@${key}`).join(', ');
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO ${this.config.table} (${columns}) OUTPUT INSERTED.* VALUES (${params})`,
      values
    );
    return result.recordset[0];
  }

  async update(id: string, values: Record<string, unknown>): Promise<Record<string, unknown> | undefined> {
    const keys = Object.keys(values).map((key) => this.validateColumn(key));
    const assignments = keys.map((key) => `${key} = @${key}`).join(', ');
    const result = await db.query<Record<string, unknown>>(
      `UPDATE ${this.config.table} SET ${assignments} OUTPUT INSERTED.* WHERE ${this.config.pk} = @id`,
      { ...values, id }
    );
    return result.recordset[0];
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
