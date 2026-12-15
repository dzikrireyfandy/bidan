import db from '../db/pool';

export interface OperasiBaru {
  kunjunganId: string;
  layananId: string;
  ruanganId: string;
  jenisAnestesi: string;
  jadwalMulai: string;
}

export interface AmbulansBaru {
  asetId?: string;
  platNomor: string;
  jenis: string;
  tahun: number;
  kapasitas: number;
  status: string;
  tglKirBerikutnya?: string;
}

export interface PerjalananBaru {
  ambulansId: string;
  pasienId: string;
  kunjunganId?: string;
  layananId: string;
  sopirStafId: string;
  asal: string;
  tujuan: string;
  waktuBerangkat?: string;
  jarakKm?: number;
}

export class RanapRepository {
  async listTempatTidur(limit: number): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP (@limit)
              tt.bed_id, tt.no_bed, tt.status, tt.ruangan_id,
              r.nama AS ruangan, r.lantai,
              k.kode AS kelas, k.nama AS kelas_nama, k.urutan AS kelas_urutan,
              occ.rawat_inap_id,
              occ.kunjungan_id,
              occ.pasien_id,
              occ.no_rm,
              occ.nama_pasien,
              occ.tgl_masuk,
              occ.dpjp_nama,
              occ.jumlah_visite,
              occ.visite_terakhir
         FROM [Tempat_Tidur] tt
         LEFT JOIN [Ruangan] r ON r.ruangan_id = tt.ruangan_id
         LEFT JOIN [Kelas_Perawatan] k ON k.kelas_id = tt.kelas_id
         OUTER APPLY (
           SELECT TOP 1
                  ri.rawat_inap_id,
                  ri.kunjungan_id,
                  CONVERT(VARCHAR(10), ri.tgl_masuk, 23) AS tgl_masuk,
                  p.pasien_id,
                  p.no_rm,
                  p.nama AS nama_pasien,
                  s.nama AS dpjp_nama,
                  (SELECT COUNT(*) FROM [Visite] v WHERE v.kunjungan_id = ri.kunjungan_id) AS jumlah_visite,
                  (SELECT TOP 1 v.catatan FROM [Visite] v WHERE v.kunjungan_id = ri.kunjungan_id ORDER BY v.waktu DESC) AS visite_terakhir
             FROM [Rawat_Inap] ri
             JOIN [Kunjungan] kj ON kj.kunjungan_id = ri.kunjungan_id
             JOIN [Pasien] p ON p.pasien_id = kj.pasien_id
             LEFT JOIN [Staf] s ON s.staf_id = kj.dpjp_staf_id
            WHERE ri.bed_id = tt.bed_id
              AND ri.tgl_keluar IS NULL
            ORDER BY ri.tgl_masuk DESC
         ) occ
        ORDER BY ISNULL(k.urutan, 99) ASC, r.nama ASC, tt.no_bed ASC`,
      { limit }
    );
    return result.recordset;
  }

  async findBedStatus(bedId: string): Promise<string | null> {
    const result = await db.query<{ status: string }>(
      `SELECT status FROM [Tempat_Tidur] WHERE bed_id = @id`,
      { id: bedId }
    );
    return result.recordset[0]?.status ?? null;
  }

  async createRawatInap(kunjunganId: string, bedId: string): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO [Rawat_Inap] (kunjungan_id, bed_id, tgl_masuk)
       OUTPUT INSERTED.*
       VALUES (@kunjungan_id, @bed_id, SYSDATETIME())`,
      { kunjungan_id: kunjunganId, bed_id: bedId }
    );
    return result.recordset[0];
  }

  async setBedStatus(bedId: string, status: string): Promise<void> {
    await db.query(`UPDATE [Tempat_Tidur] SET status = @status WHERE bed_id = @id`, {
      id: bedId,
      status
    });
  }

  async findRawatInapBed(id: string): Promise<string | null> {
    const result = await db.query<{ bed_id: string }>(
      `SELECT bed_id FROM [Rawat_Inap] WHERE rawat_inap_id = @id`,
      { id }
    );
    return result.recordset[0]?.bed_id ?? null;
  }

  async pindahBed(id: string, bedId: string, alasan?: string): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `UPDATE [Rawat_Inap] SET bed_id = @bed_id, alasan_pindah = @alasan
       OUTPUT INSERTED.* WHERE rawat_inap_id = @id`,
      { id, bed_id: bedId, alasan: alasan ?? null }
    );
    return result.recordset[0];
  }

  async pulangRawatInap(id: string, caraKeluar: string, catatan?: string): Promise<number> {
    const result = await db.query<{ kode_hasil: number }>(
      `DECLARE @kode INT;
       EXEC [dbo].[sp_pulang_rawat_inap]
            @rawat_inap_id = @id, @cara_keluar = @cara,
            @catatan_pulang = @catatan, @kode_hasil = @kode OUTPUT;
       SELECT @kode AS kode_hasil;`,
      { id, cara: caraKeluar, catatan: catatan ?? null }
    );
    return result.recordset[0]?.kode_hasil ?? -1;
  }

  async createVisite(
    kunjunganId: string,
    stafId: string | null,
    catatan: string
  ): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO [Visite] (kunjungan_id, staf_id, waktu, catatan)
       OUTPUT INSERTED.*
       VALUES (@kunjungan_id, @staf_id, SYSDATETIME(), @catatan)`,
      { kunjungan_id: kunjunganId, staf_id: stafId, catatan }
    );
    return result.recordset[0];
  }

  async createTriase(input: {
    kunjunganId: string;
    stafId: string | null;
    level: string;
    keluhanUtama: string;
    keputusan?: string;
  }): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `DECLARE @sid UNIQUEIDENTIFIER = COALESCE(@staf_id, (SELECT TOP 1 dpjp_staf_id FROM [Kunjungan] WHERE kunjungan_id = @kunjungan_id), (SELECT TOP 1 staf_id FROM [Staf] WHERE aktif = 1));
       INSERT INTO [Triase] (kunjungan_id, staf_id, level, keluhan_utama, waktu, keputusan)
       OUTPUT INSERTED.*
       VALUES (@kunjungan_id, @sid, @level, @keluhan, SYSDATETIME(), ISNULL(@keputusan, 'OBSERVASI_IGD'))`,
      {
        kunjungan_id: input.kunjunganId,
        staf_id: input.stafId,
        level: input.level,
        keluhan: input.keluhanUtama,
        keputusan: input.keputusan ?? null
      }
    );
    return result.recordset[0];
  }

  async listIgdAntrean(): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT t.triase_id, t.level, t.keluhan_utama, t.keputusan, t.waktu,
              k.kunjungan_id, k.status AS status_kunjungan,
              p.pasien_id, p.no_rm, p.nama AS nama_pasien,
              s.nama AS dpjp_nama
         FROM [Triase] t
         JOIN [Kunjungan] k ON k.kunjungan_id = t.kunjungan_id
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
         LEFT JOIN [Staf] s ON s.staf_id = k.dpjp_staf_id
        WHERE k.status <> 'SELESAI'
        ORDER BY t.level ASC, t.waktu ASC`
    );
    return result.recordset;
  }

  async listOperasi(limit: number): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP (@limit) o.*, p.nama AS nama_pasien, p.no_rm, r.nama AS ruangan, l.nama AS nama_layanan
         FROM [Operasi] o
         JOIN [Kunjungan] k ON k.kunjungan_id = o.kunjungan_id
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
         LEFT JOIN [Ruangan] r ON r.ruangan_id = o.ruangan_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = o.layanan_id
        ORDER BY o.jadwal_mulai DESC`,
      { limit }
    );
    return result.recordset;
  }

  async countOperasiBentrok(ruanganId: string, jadwal: string): Promise<number> {
    const result = await db.query<{ jumlah: number }>(
      `SELECT COUNT(*) AS jumlah FROM [Operasi]
        WHERE ruangan_id = @ruangan AND status NOT IN ('SELESAI', 'BATAL')
          AND jadwal_mulai = CAST(@jadwal AS DATETIME2)`,
      { ruangan: ruanganId, jadwal }
    );
    return result.recordset[0]?.jumlah ?? 0;
  }

  async createOperasi(input: OperasiBaru): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO [Operasi] (kunjungan_id, layanan_id, ruangan_id, jenis_anestesi, jadwal_mulai, waktu_mulai, status)
       OUTPUT INSERTED.*
       VALUES (@kunjungan_id, @layanan, @ruangan, @anestesi, CAST(@jadwal AS DATETIME2), CAST(@jadwal AS DATETIME2), 'DIJADWALKAN')`,
      {
        kunjungan_id: input.kunjunganId,
        layanan: input.layananId,
        ruangan: input.ruanganId,
        anestesi: input.jenisAnestesi,
        jadwal: input.jadwalMulai
      }
    );
    return result.recordset[0];
  }

  async updateOperasi(
    id: string,
    values: Record<string, unknown>
  ): Promise<Record<string, unknown> | undefined> {
    const allowed = ['waktu_mulai', 'waktu_selesai', 'status', 'laporan'];
    const keys = Object.keys(values);
    for (const key of keys) {
      if (!allowed.includes(key)) {
        throw new Error(`Kolom operasi tidak valid: ${key}`);
      }
    }
    const assignments = keys
      .map((key) => (key.startsWith('waktu_') ? `${key} = CAST(@${key} AS DATETIME2)` : `${key} = @${key}`))
      .join(', ');
    const result = await db.query<Record<string, unknown>>(
      `UPDATE [Operasi] SET ${assignments} OUTPUT INSERTED.* WHERE operasi_id = @id`,
      { ...values, id }
    );
    return result.recordset[0];
  }

  async listAmbulans(): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT ambulans_id, aset_id, plat_nomor, jenis, tahun, kapasitas, status, tgl_kir_berikutnya
         FROM [Ambulans] ORDER BY plat_nomor ASC`
    );
    return result.recordset;
  }

  async createAmbulans(input: AmbulansBaru): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO [Ambulans] (aset_id, plat_nomor, jenis, tahun, kapasitas, status, tgl_kir_berikutnya)
       OUTPUT INSERTED.*
       VALUES (@aset, @plat, @jenis, @tahun, @kapasitas, @status,
               ISNULL(TRY_CAST(@kir AS DATE), DATEADD(YEAR, 1, CAST(SYSDATETIME() AS DATE))))`,
      {
        aset: input.asetId ?? null,
        plat: input.platNomor,
        jenis: input.jenis,
        tahun: input.tahun,
        kapasitas: input.kapasitas,
        status: input.status,
        kir: input.tglKirBerikutnya ?? null
      }
    );
    return result.recordset[0];
  }

  async createPerjalanan(input: PerjalananBaru): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO [Perjalanan_Ambulans]
         (ambulans_id, pasien_id, kunjungan_id, layanan_id, sopir_staf_id, asal, tujuan, waktu_berangkat, jarak_km, status)
       OUTPUT INSERTED.*
       VALUES (@ambulans_id, @pasien, @kunjungan, @layanan, @sopir, @asal, @tujuan,
               ISNULL(CAST(@berangkat AS DATETIME2), SYSDATETIME()), ISNULL(@jarak, 0), 'BERANGKAT')`,
      {
        ambulans_id: input.ambulansId,
        pasien: input.pasienId,
        kunjungan: input.kunjunganId ?? null,
        layanan: input.layananId,
        sopir: input.sopirStafId,
        asal: input.asal,
        tujuan: input.tujuan,
        berangkat: input.waktuBerangkat ?? null,
        jarak: input.jarakKm ?? null
      }
    );
    return result.recordset[0];
  }

  async listPerjalanan(limit: number): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP (@limit) pj.*, a.plat_nomor, p.nama AS nama_pasien, p.no_rm, s.nama AS nama_sopir
         FROM [Perjalanan_Ambulans] pj
         JOIN [Ambulans] a ON a.ambulans_id = pj.ambulans_id
         LEFT JOIN [Pasien] p ON p.pasien_id = pj.pasien_id
         LEFT JOIN [Staf] s ON s.staf_id = pj.sopir_staf_id
        ORDER BY pj.waktu_berangkat DESC`,
      { limit }
    );
    return result.recordset;
  }

  async listKunjunganPaged(input: {
    page: number;
    limit: number;
    q?: string | null;
    jenisKunjungan?: string | null;
    status?: string | null;
    unitId?: string | null;
  }): Promise<{ rows: Record<string, unknown>[]; total: number }> {
    const offset = (input.page - 1) * input.limit;
    const term = input.q?.trim() ? `%${input.q.trim()}%` : null;

    const countRes = await db.query<{ total: number }>(
      `SELECT COUNT(*) AS total
         FROM [Kunjungan] k
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
         LEFT JOIN [Unit_Pelayanan] u ON u.unit_id = k.unit_id
        WHERE (@jenis IS NULL OR k.jenis_kunjungan = @jenis)
          AND (@status IS NULL OR k.status = @status)
          AND (@unit_id IS NULL OR k.unit_id = @unit_id)
          AND (@term IS NULL OR p.nama LIKE @term OR p.no_rm LIKE @term OR p.nik LIKE @term OR u.nama LIKE @term)`,
      {
        jenis: input.jenisKunjungan ?? null,
        status: input.status ?? null,
        unit_id: input.unitId ?? null,
        term
      }
    );
    const total = Number(countRes.recordset[0]?.total ?? 0);

    const rowsRes = await db.query<Record<string, unknown>>(
      `SELECT k.kunjungan_id,
              k.pasien_id,
              p.no_rm,
              p.nama AS nama_pasien,
              p.jenis_kelamin,
              k.unit_id,
              u.nama AS nama_unit,
              u.kode AS kode_unit,
              k.dpjp_staf_id,
              s.nama AS dpjp_nama,
              k.penjamin_id,
              pj.nama AS nama_penjamin,
              k.jenis_kunjungan,
              k.status,
              k.cara_keluar,
              CONVERT(VARCHAR(10), k.tgl_masuk, 23) AS tgl_masuk,
              CONVERT(VARCHAR(10), k.tgl_keluar, 23) AS tgl_keluar,
              k.created_at,
              tr.level AS triase_level,
              tr.keluhan_utama AS triase_keluhan,
              ri.rawat_inap_id,
              tt.no_bed,
              rg.nama AS nama_ruangan_ranap
         FROM [Kunjungan] k
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
         LEFT JOIN [Unit_Pelayanan] u ON u.unit_id = k.unit_id
         LEFT JOIN [Staf] s ON s.staf_id = k.dpjp_staf_id
         LEFT JOIN [Penjamin] pj ON pj.penjamin_id = k.penjamin_id
         OUTER APPLY (
           SELECT TOP 1 level, keluhan_utama
             FROM [Triase] t
            WHERE t.kunjungan_id = k.kunjungan_id
            ORDER BY t.waktu DESC
         ) tr
         OUTER APPLY (
           SELECT TOP 1 r.rawat_inap_id, r.bed_id
             FROM [Rawat_Inap] r
            WHERE r.kunjungan_id = k.kunjungan_id
              AND r.tgl_keluar IS NULL
            ORDER BY r.tgl_masuk DESC
         ) ri
         LEFT JOIN [Tempat_Tidur] tt ON tt.bed_id = ri.bed_id
         LEFT JOIN [Ruangan] rg ON rg.ruangan_id = tt.ruangan_id
        WHERE (@jenis IS NULL OR k.jenis_kunjungan = @jenis)
          AND (@status IS NULL OR k.status = @status)
          AND (@unit_id IS NULL OR k.unit_id = @unit_id)
          AND (@term IS NULL OR p.nama LIKE @term OR p.no_rm LIKE @term OR p.nik LIKE @term OR u.nama LIKE @term)
        ORDER BY k.created_at DESC
       OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      {
        jenis: input.jenisKunjungan ?? null,
        status: input.status ?? null,
        unit_id: input.unitId ?? null,
        term,
        offset,
        limit: input.limit
      }
    );

    return { rows: rowsRes.recordset, total };
  }

  async createAdmisiRs(input: {
    pasienId: string;
    unitId: string;
    dpjpStafId?: string | null;
    penjaminId?: string | null;
    layananId?: string | null;
    jenisKunjungan: string;
    stafId?: string | null;
  }): Promise<Record<string, unknown>> {
    const res = await db.query<Record<string, unknown>>(
      `DECLARE @today DATE = CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00') AS DATE);
       DECLARE @dpjp UNIQUEIDENTIFIER = COALESCE(
         @dpjp_id,
         (SELECT TOP 1 s.staf_id FROM [Staf] s WHERE s.unit_id = @unit_id AND s.aktif = 1),
         (SELECT TOP 1 s.staf_id FROM [Staf] s WHERE s.aktif = 1)
       );
       DECLARE @penjamin UNIQUEIDENTIFIER = COALESCE(
         @penjamin_id,
         (SELECT TOP 1 penjamin_id FROM [Penjamin] WHERE aktif = 1 ORDER BY CASE WHEN jenis = 'MANDIRI' THEN 0 ELSE 1 END)
       );
       DECLARE @out TABLE (kunjungan_id UNIQUEIDENTIFIER);
       INSERT INTO [Kunjungan] (pasien_id, unit_id, dpjp_staf_id, penjamin_id, jenis_kunjungan, tgl_masuk, status)
       OUTPUT INSERTED.kunjungan_id INTO @out
       VALUES (@pasien_id, @unit_id, @dpjp, @penjamin, @jenis, @today, 'AKTIF');

       DECLARE @kid UNIQUEIDENTIFIER = (SELECT TOP 1 kunjungan_id FROM @out);

       IF @kid IS NOT NULL AND @layanan_id IS NOT NULL
       BEGIN
         INSERT INTO [Tindakan_Kunjungan] (tindakan_id, kunjungan_id, layanan_id, staf_id, qty, waktu)
         VALUES (NEWID(), @kid, @layanan_id, @dpjp, 1, SYSDATETIME());

         DECLARE @tout TABLE (tagihan_id UNIQUEIDENTIFIER);
         INSERT INTO [Tagihan] (kunjungan_id, total_tagihan, total_dibayar, status, tgl_terbit)
         OUTPUT INSERTED.tagihan_id INTO @tout
         VALUES (@kid, 0, 0, 'BELUM_LUNAS', @today);
         DECLARE @tid UNIQUEIDENTIFIER = (SELECT TOP 1 tagihan_id FROM @tout);
         DECLARE @hrg DECIMAL(18,2) = ISNULL((
           SELECT TOP 1 harga FROM [Harga_Layanan]
            WHERE layanan_id = @layanan_id
              AND (berlaku_sampai IS NULL OR berlaku_sampai >= @today)
            ORDER BY berlaku_dari DESC
         ), 100000);
         IF @hrg <= 0 SET @hrg = 100000;
         INSERT INTO [Tagihan_Rincian] (tagihan_id, layanan_id, obat_id, paket_id, qty, harga_satuan, subtotal)
         VALUES (@tid, @layanan_id, NULL, NULL, 1, @hrg, @hrg);
         UPDATE [Tagihan] SET total_tagihan = @hrg WHERE tagihan_id = @tid;
       END

       SELECT k.*, p.nama AS nama_pasien, p.no_rm
         FROM [Kunjungan] k
         JOIN [Pasien] p ON p.pasien_id = k.pasien_id
        WHERE k.kunjungan_id = @kid;`,
      {
        pasien_id: input.pasienId,
        unit_id: input.unitId,
        dpjp_id: input.dpjpStafId ?? input.stafId ?? null,
        penjamin_id: input.penjaminId ?? null,
        layanan_id: input.layananId ?? null,
        jenis: input.jenisKunjungan
      }
    );
    return res.recordset[0] ?? {};
  }
}

export default RanapRepository;
