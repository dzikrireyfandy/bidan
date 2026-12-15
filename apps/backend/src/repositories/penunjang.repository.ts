import db from '../db/pool';

export class PenunjangRepository {
  async createOrder(
    kunjunganId: string,
    stafId: string | null,
    jenis: string
  ): Promise<string | null> {
    const result = await db.query<{ order_id: string }>(
      `DECLARE @sid UNIQUEIDENTIFIER = COALESCE(@staf_id, (SELECT TOP 1 dpjp_staf_id FROM [Kunjungan] WHERE kunjungan_id = @kunjungan_id), (SELECT TOP 1 staf_id FROM [Staf] WHERE aktif = 1));
       INSERT INTO [Order_Penunjang] (kunjungan_id, staf_pemesan_id, jenis, waktu_order, status)
       OUTPUT INSERTED.order_id
       VALUES (@kunjungan_id, @sid, @jenis, SYSDATETIME(), 'DIPESAN')`,
      { kunjungan_id: kunjunganId, staf_id: stafId, jenis }
    );
    return result.recordset[0]?.order_id ?? null;
  }

  async createOrderDetail(orderId: string, layananId: string): Promise<void> {
    await db.query(
      `INSERT INTO [Order_Penunjang_Detail] (order_id, layanan_id, status) VALUES (@order_id, @layanan_id, 'MENUNGGU')`,
      { order_id: orderId, layanan_id: layananId }
    );
  }

  async listOrder(kunjunganId: string): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT o.order_id, o.jenis, o.waktu_order, o.status,
              d.order_detail_id, d.layanan_id, l.nama AS nama_layanan, d.status AS status_detail
         FROM [Order_Penunjang] o
         LEFT JOIN [Order_Penunjang_Detail] d ON d.order_id = o.order_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = d.layanan_id
        WHERE o.kunjungan_id = @id
        ORDER BY o.waktu_order DESC`,
      { id: kunjunganId }
    );
    return result.recordset;
  }

  async listAllOrdersPaged(input: {
    page: number;
    limit: number;
    jenis?: string | null;
    status?: string | null;
    q?: string | null;
  }): Promise<{ rows: Record<string, unknown>[]; total: number }> {
    const offset = (input.page - 1) * input.limit;
    const term = input.q?.trim() ? `%${input.q.trim()}%` : null;

    const countRes = await db.query<{ total: number }>(
      `SELECT COUNT(*) AS total
         FROM [Order_Penunjang_Detail] d
         JOIN [Order_Penunjang] o ON o.order_id = d.order_id
         JOIN [Kunjungan] k ON k.kunjungan_id = o.kunjungan_id
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = d.layanan_id
        WHERE (@jenis IS NULL OR o.jenis = @jenis)
          AND (@status IS NULL OR d.status = @status)
          AND (@term IS NULL OR p.nama LIKE @term OR p.no_rm LIKE @term OR l.nama LIKE @term)`,
      { jenis: input.jenis ?? null, status: input.status ?? null, term }
    );
    const total = Number(countRes.recordset[0]?.total ?? 0);

    const rowsRes = await db.query<Record<string, unknown>>(
      `SELECT o.order_id, o.jenis, o.waktu_order, o.status AS status_order,
              d.order_detail_id, d.layanan_id, d.status AS status_detail,
              l.nama AS nama_layanan, l.kode AS kode_layanan,
              k.kunjungan_id, k.jenis_kunjungan,
              p.pasien_id, p.no_rm, p.nama AS nama_pasien,
              s.nama AS nama_pemesan,
              (
                SELECT hl.hasil_lab_id, hl.parameter_id, pl.nama AS nama_parameter,
                       pl.satuan, pl.nilai_rujukan_min, pl.nilai_rujukan_maks,
                       hl.nilai, hl.flag, hl.waktu
                  FROM [Hasil_Lab] hl
                  LEFT JOIN [Parameter_Lab] pl ON pl.parameter_id = hl.parameter_id
                 WHERE hl.order_detail_id = d.order_detail_id
                 FOR JSON PATH
              ) AS hasil_lab_json,
              hr.temuan AS hasil_rad_temuan,
              hr.kesan AS hasil_rad_kesan,
              hr.waktu AS hasil_rad_waktu
         FROM [Order_Penunjang_Detail] d
         JOIN [Order_Penunjang] o ON o.order_id = d.order_id
         JOIN [Kunjungan] k ON k.kunjungan_id = o.kunjungan_id
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = d.layanan_id
         LEFT JOIN [Staf] s ON s.staf_id = o.staf_pemesan_id
         OUTER APPLY (
           SELECT TOP 1 temuan, kesan, waktu
             FROM [Hasil_Radiologi] r
            WHERE r.order_detail_id = d.order_detail_id
            ORDER BY r.waktu DESC
         ) hr
        WHERE (@jenis IS NULL OR o.jenis = @jenis)
          AND (@status IS NULL OR d.status = @status)
          AND (@term IS NULL OR p.nama LIKE @term OR p.no_rm LIKE @term OR l.nama LIKE @term)
        ORDER BY o.waktu_order DESC
       OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      {
        jenis: input.jenis ?? null,
        status: input.status ?? null,
        term,
        offset,
        limit: input.limit
      }
    );
    return { rows: rowsRes.recordset, total };
  }

  async createHasilLab(input: {
    orderDetailId: string;
    parameterId: string;
    stafId: string | null;
    nilai: string;
    flag?: string;
  }): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `DECLARE @sid UNIQUEIDENTIFIER = COALESCE(@staf, (SELECT TOP 1 staf_id FROM [Staf] WHERE aktif = 1));
       INSERT INTO [Hasil_Lab] (order_detail_id, parameter_id, staf_id, nilai, flag, waktu)
       OUTPUT INSERTED.*
       VALUES (@detail, @parameter, @sid, @nilai, ISNULL(@flag, 'NORMAL'), SYSDATETIME())`,
      {
        detail: input.orderDetailId,
        parameter: input.parameterId,
        staf: input.stafId,
        nilai: input.nilai,
        flag: input.flag ?? null
      }
    );
    return result.recordset[0];
  }

  async createHasilRadiologi(input: {
    orderDetailId: string;
    stafId: string | null;
    temuan: string;
    kesan: string;
    berkas?: string;
  }): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `DECLARE @sid UNIQUEIDENTIFIER = COALESCE(@staf, (SELECT TOP 1 staf_id FROM [Staf] WHERE aktif = 1));
       INSERT INTO [Hasil_Radiologi] (order_detail_id, radiolog_staf_id, temuan, kesan, berkas_gambar, waktu)
       OUTPUT INSERTED.*
       VALUES (@detail, @sid, @temuan, @kesan, ISNULL(@berkas, ''), SYSDATETIME())`,
      {
        detail: input.orderDetailId,
        staf: input.stafId,
        temuan: input.temuan,
        kesan: input.kesan,
        berkas: input.berkas ?? null
      }
    );
    return result.recordset[0];
  }

  async markDetailSelesai(orderDetailId: string): Promise<void> {
    await db.query(
      `UPDATE [Order_Penunjang_Detail] SET status = 'SELESAI' WHERE order_detail_id = @id`,
      { id: orderDetailId }
    );
  }
}

export default PenunjangRepository;
