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
                wv.nama AS village_name
           FROM [Staf] s
           LEFT JOIN [Profesi] pr ON pr.profesi_id = s.profesi_id
           LEFT JOIN [Unit_Pelayanan] up ON up.unit_id = s.unit_id
           LEFT JOIN dbo.[Wilayah_Provinsi] wp ON wp.province_id = s.province_id
           LEFT JOIN dbo.[Wilayah_Kabupaten] wr ON wr.regency_id = s.regency_id
           LEFT JOIN dbo.[Wilayah_Kecamatan] wd ON wd.district_id = s.district_id
           LEFT JOIN dbo.[Wilayah_Kelurahan] wv ON wv.village_id = s.village_id
          WHERE @term IS NULL OR s.nama LIKE @term OR s.nip LIKE @term OR s.jabatan LIKE @term OR s.alamat LIKE @term
          ORDER BY s.${order} ASC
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
