import { randomUUID } from 'node:crypto';
import ApiError from '../errors/ApiError';
import db from '../db/pool';

const ALERGI_COLUMNS = ['kategori', 'nama', 'keterangan', 'aktif'] as const;

export interface WalkInInput {
  nik: string;
  nama: string;
  jenis_kelamin: string;
  tgl_lahir: string;
  tempat_lahir: string;
  alamat: string;
  province_id?: string | null;
  regency_id?: string | null;
  district_id?: string | null;
  village_id?: string | null;
  street_address?: string | null;
  house_number?: string | null;
  rt?: string | null;
  rw?: string | null;
  postal_code?: string | null;
  no_telepon: string;
  gol_darah: string;
  status_pernikahan: string;
  pekerjaan: string;
  email?: string;
  jenis_pembayaran?: string;
}

export interface AlergiInput {
  obat_id?: string;
  kategori: string;
  nama: string;
  keterangan?: string;
}

export class PasienRepository {
  async searchIdentitas(limit: number, term: string | null): Promise<Record<string, unknown>[]> {
    const paged = await this.searchIdentitasPaged({ limit, page: 1, term });
    return paged.rows;
  }

  async searchIdentitasPaged(input: {
    page: number;
    limit: number;
    term: string | null;
    sortBy?: string;
    sortDir?: string;
  }): Promise<{ rows: Record<string, unknown>[]; total: number }> {
    const offset = (input.page - 1) * input.limit;
    const sortMap: Record<string, string> = {
      nama: 'p.nama',
      no_rm: 'p.no_rm',
      tgl_lahir: 'p.tgl_lahir',
      created_at: 'p.created_at'
    };
    const orderCol = sortMap[input.sortBy ?? 'nama'] ?? 'p.nama';
    const orderDir = String(input.sortDir ?? 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const countRes = await db.query<{ total: number }>(
      `SELECT COUNT(*) AS total
         FROM [Pasien] p
        WHERE @term IS NULL OR p.nama LIKE @term OR p.nik LIKE @term OR p.no_rm LIKE @term OR p.alamat LIKE @term`,
      { term: input.term }
    );
    const total = Number(countRes.recordset[0]?.total ?? 0);

    const result = await db.query<Record<string, unknown>>(
      `SELECT p.pasien_id, p.no_rm, RTRIM(p.nik) AS nik, p.nama, p.jenis_kelamin,
              CONVERT(VARCHAR(10), p.tgl_lahir, 23) AS tgl_lahir,
              p.tempat_lahir, p.no_telepon, p.alamat, p.email,
              p.gol_darah, p.status_pernikahan, p.pekerjaan,
              ISNULL(p.jenis_pembayaran, 'MANDIRI') AS jenis_pembayaran,
              p.province_id, p.regency_id, p.district_id, p.village_id,
              p.street_address, p.house_number, p.rt, p.rw, p.postal_code,
              wp.nama AS province_name, wr.nama AS regency_name,
              wd.nama AS district_name, wv.nama AS village_name
         FROM [Pasien] p
         LEFT JOIN dbo.[Wilayah_Provinsi] wp ON wp.province_id = p.province_id
         LEFT JOIN dbo.[Wilayah_Kabupaten] wr ON wr.regency_id = p.regency_id
         LEFT JOIN dbo.[Wilayah_Kecamatan] wd ON wd.district_id = p.district_id
         LEFT JOIN dbo.[Wilayah_Kelurahan] wv ON wv.village_id = p.village_id
        WHERE @term IS NULL OR p.nama LIKE @term OR p.nik LIKE @term OR p.no_rm LIKE @term OR p.alamat LIKE @term
        ORDER BY ${orderCol} ${orderDir}
       OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      { offset, limit: input.limit, term: input.term }
    );
    return { rows: result.recordset, total };
  }

  async findByNik(nik: string): Promise<string | null> {
    const result = await db.query<{ pasien_id: string }>(
      `SELECT TOP 1 pasien_id FROM [Pasien] WHERE RTRIM(nik) = @nik`,
      { nik }
    );
    return result.recordset[0]?.pasien_id ?? null;
  }

  async findByNikExcluding(nik: string, excludePasienId: string): Promise<string | null> {
    const result = await db.query<{ pasien_id: string }>(
      `SELECT TOP 1 pasien_id FROM [Pasien] WHERE RTRIM(nik) = @nik AND pasien_id <> @excludeId`,
      { nik, excludeId: excludePasienId }
    );
    return result.recordset[0]?.pasien_id ?? null;
  }

  async createPasien(body: WalkInInput): Promise<string | null> {
    const rawJk = (body.jenis_kelamin || '').trim().toUpperCase();
    const jk = rawJk === 'L' || rawJk.startsWith('LAKI') ? 'L' : 'P';
    const result = await db.query<{ pasien_id: string }>(
      `INSERT INTO [Pasien]
         (no_rm, nik, nama, jenis_kelamin, tgl_lahir, tempat_lahir, alamat,
          province_id, regency_id, district_id, village_id, street_address, house_number, rt, rw, postal_code,
          no_telepon, gol_darah, status_pernikahan, pekerjaan, email, jenis_pembayaran)
       OUTPUT INSERTED.pasien_id
       VALUES (RIGHT('000000' + CAST(NEXT VALUE FOR dbo.Seq_NoRM AS VARCHAR(10)), 6),
               @nik, @nama, @jenis_kelamin, @tgl_lahir, @tempat_lahir, @alamat,
               @province_id, @regency_id, @district_id, @village_id,
               @street_address, @house_number, @rt, @rw, @postal_code,
               @no_telepon, @gol_darah, @status_pernikahan, @pekerjaan, @email, @jenis_pembayaran)`,
      {
        nik: body.nik.trim(),
        nama: body.nama.trim(),
        jenis_kelamin: jk,
        tgl_lahir: body.tgl_lahir,
        tempat_lahir: body.tempat_lahir,
        alamat: body.alamat,
        province_id: body.province_id ?? null,
        regency_id: body.regency_id ?? null,
        district_id: body.district_id ?? null,
        village_id: body.village_id ?? null,
        street_address: body.street_address ?? null,
        house_number: body.house_number ?? null,
        rt: body.rt ?? null,
        rw: body.rw ?? null,
        postal_code: body.postal_code ?? null,
        no_telepon: body.no_telepon.trim().slice(0, 16),
        gol_darah: body.gol_darah,
        status_pernikahan: body.status_pernikahan,
        pekerjaan: body.pekerjaan,
        email: body.email ?? null,
        jenis_pembayaran: body.jenis_pembayaran ?? 'MANDIRI'
      }
    );
    return result.recordset[0]?.pasien_id ?? null;
  }

  async updatePasien(
    id: string,
    fields: Record<string, unknown>
  ): Promise<Record<string, unknown> | undefined> {
    const allowed = [
      'nik',
      'nama',
      'jenis_kelamin',
      'tgl_lahir',
      'tempat_lahir',
      'alamat',
      'province_id',
      'regency_id',
      'district_id',
      'village_id',
      'street_address',
      'house_number',
      'rt',
      'rw',
      'postal_code',
      'no_telepon',
      'gol_darah',
      'status_pernikahan',
      'pekerjaan',
      'email',
      'jenis_pembayaran'
    ] as const;
    const setClauses: string[] = [];
    const params: Record<string, unknown> = { id };
    for (const col of allowed) {
      if (col in fields && fields[col] !== undefined) {
        setClauses.push(`${col} = @${col}`);
        params[col] = fields[col];
      }
    }
    if (setClauses.length === 0) {
      return this.findById(id);
    }
    const result = await db.query<Record<string, unknown>>(
      `UPDATE [Pasien]
          SET ${setClauses.join(', ')}
        OUTPUT INSERTED.pasien_id
        WHERE pasien_id = @id`,
      params
    );
    if (!result.recordset[0]?.pasien_id) return undefined;
    return this.findById(id);
  }

  async syncPasienIdentitas(pasienId: string, body: WalkInInput): Promise<void> {
    const rawJk = (body.jenis_kelamin || '').trim().toUpperCase();
    if (!rawJk) return;
    const jk = rawJk === 'L' || rawJk.startsWith('LAKI') ? 'L' : 'P';
    await db.query(
      `UPDATE [Pasien]
          SET jenis_kelamin = @jk,
              email = COALESCE(@email, email),
              alamat = CASE WHEN @alamat IS NOT NULL AND LEN(@alamat) > 0 THEN @alamat ELSE alamat END,
              province_id = COALESCE(@province_id, province_id),
              regency_id = COALESCE(@regency_id, regency_id),
              district_id = COALESCE(@district_id, district_id),
              village_id = COALESCE(@village_id, village_id),
              street_address = COALESCE(@street_address, street_address),
              house_number = COALESCE(@house_number, house_number),
              rt = COALESCE(@rt, rt),
              rw = COALESCE(@rw, rw),
              postal_code = COALESCE(@postal_code, postal_code)
        WHERE pasien_id = @id`,
      {
        id: pasienId,
        jk,
        email: body.email ?? null,
        alamat: body.alamat || null,
        province_id: body.province_id ?? null,
        regency_id: body.regency_id ?? null,
        district_id: body.district_id ?? null,
        village_id: body.village_id ?? null,
        street_address: body.street_address ?? null,
        house_number: body.house_number ?? null,
        rt: body.rt ?? null,
        rw: body.rw ?? null,
        postal_code: body.postal_code ?? null
      }
    );
  }

  async findDokterAktif(): Promise<string | null> {
    const result = await db.query<{ staf_id: string }>(
      `SELECT TOP 1 s.staf_id
         FROM [Staf] s
         JOIN [Profesi] pr ON pr.profesi_id = s.profesi_id
        WHERE s.aktif = 1 AND pr.kode LIKE 'DOKTER%'
        ORDER BY s.nama ASC`
    );
    return result.recordset[0]?.staf_id ?? null;
  }

  async findPenjaminPertama(): Promise<string | null> {
    const result = await db.query<{ penjamin_id: string }>(
      `SELECT TOP 1 penjamin_id FROM [Penjamin] ORDER BY nama ASC`
    );
    return result.recordset[0]?.penjamin_id ?? null;
  }

  async createKunjungan(input: {
    pasienId: string;
    unitId: string;
    dpjpId: string;
    penjaminId: string;
    jenis: string;
  }): Promise<string | null> {
    const result = await db.query<{ kunjungan_id: string }>(
      `INSERT INTO [Kunjungan]
         (pasien_id, unit_id, dpjp_staf_id, penjamin_id, jenis_kunjungan, tgl_masuk, status)
       OUTPUT INSERTED.kunjungan_id
       VALUES (@pasien_id, @unit_id, @dpjp_staf_id, @penjamin_id, @jenis, CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00') AS DATE), 'MENUNGGU')`,
      {
        pasien_id: input.pasienId,
        unit_id: input.unitId,
        dpjp_staf_id: input.dpjpId,
        penjamin_id: input.penjaminId,
        jenis: input.jenis
      }
    );
    return result.recordset[0]?.kunjungan_id ?? null;
  }

  async cekReservasiAktifUntukWalkIn(pasienId: string, jadwalId?: string): Promise<void> {
    const targetRes = jadwalId
      ? await db.query<{
          jadwal_id: string;
          tanggal: string;
          jam_mulai: string;
          jam_selesai: string;
          kuota_maks: number;
        }>(
          `SELECT TOP 1 jadwal_id,
                  CONVERT(VARCHAR(10), tanggal, 23) AS tanggal,
                  CONVERT(VARCHAR(8), jam_mulai, 108) AS jam_mulai,
                  CONVERT(VARCHAR(8), jam_selesai, 108) AS jam_selesai,
                  kuota_maks
             FROM [Jadwal_Praktik] WHERE jadwal_id = @jid AND aktif = 1`,
          { jid: jadwalId }
        )
      : await db.query<{
          jadwal_id: string;
          tanggal: string;
          jam_mulai: string;
          jam_selesai: string;
          kuota_maks: number;
        }>(
          `SELECT TOP 1 jadwal_id,
                  CONVERT(VARCHAR(10), tanggal, 23) AS tanggal,
                  CONVERT(VARCHAR(8), jam_mulai, 108) AS jam_mulai,
                  CONVERT(VARCHAR(8), jam_selesai, 108) AS jam_selesai,
                  kuota_maks
             FROM [Jadwal_Praktik]
            WHERE aktif = 1 AND tanggal >= CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00') AS DATE)
            ORDER BY tanggal ASC, jam_mulai ASC`
        );

    const jadwal = targetRes.recordset[0];
    if (!jadwal) return;

    const dupRes = await db.query<Record<string, unknown>>(
      `SELECT TOP 1
              r.reservasi_id,
              r.nomor_antrean,
              r.status,
              CONVERT(VARCHAR(10), j.tanggal, 23) AS tanggal_antrean,
              LEFT(CONVERT(VARCHAR(8), j.jam_mulai, 108), 5) AS jam_mulai,
              LEFT(CONVERT(VARCHAR(8), j.jam_selesai, 108), 5) AS jam_selesai,
              l.nama AS layanan_nama
         FROM [Reservasi] r
         JOIN [Jadwal_Praktik] j ON j.jadwal_id = r.jadwal_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = r.layanan_id
        WHERE r.pasien_id = @pid
          AND r.status IN ('MENUNGGU', 'DIPANGGIL', 'DILAYANI')
          AND (
            r.jadwal_id = @jid
            OR (
              CAST(j.tanggal AS DATE) = CAST(@tgl AS DATE)
              AND CONVERT(VARCHAR(8), j.jam_mulai, 108) = @jamMulai
              AND CONVERT(VARCHAR(8), j.jam_selesai, 108) = @jamSelesai
            )
          )`,
      {
        pid: pasienId,
        jid: jadwal.jadwal_id,
        tgl: jadwal.tanggal,
        jamMulai: jadwal.jam_mulai,
        jamSelesai: jadwal.jam_selesai
      }
    );
    if (dupRes.recordset[0]) {
      throw ApiError.conflict(
        'Anda sudah memiliki antrean aktif pada sesi ini. Silakan gunakan reservasi yang sudah terdaftar.',
        { existing_reservasi: dupRes.recordset[0] },
        'ERR-RSV-04'
      );
    }

    const cntRes = await db.query<{ jml: number }>(
      `SELECT COUNT(*) AS jml FROM [Reservasi] WHERE jadwal_id = @jid AND status NOT IN ('BATAL', 'TIDAK_HADIR')`,
      { jid: jadwal.jadwal_id }
    );
    if (Number(cntRes.recordset[0]?.jml ?? 0) >= Number(jadwal.kuota_maks ?? 0)) {
      throw ApiError.fromCode('ERR-RSV-01');
    }
  }

  async syncWalkInReservasiDanTagihan(input: {
    pasienId: string;
    kunjunganId: string;
    layananId?: string;
    jadwalId?: string;
  }): Promise<{ nomor_antrean?: number }> {
    let nomorAntrean: number | undefined;
    try {
      const targetJadwalRes = input.jadwalId
        ? await db.query<{ jadwal_id: string; tanggal: string; jam_mulai: string; jam_selesai: string; durasi_per_pasien: number; kuota_maks: number }>(
            `SELECT TOP 1 jadwal_id,
                    CONVERT(VARCHAR(10), tanggal, 23) AS tanggal,
                    CONVERT(VARCHAR(8), jam_mulai, 108) AS jam_mulai,
                    CONVERT(VARCHAR(8), jam_selesai, 108) AS jam_selesai,
                    ISNULL(durasi_per_pasien, 20) AS durasi_per_pasien,
                    kuota_maks
               FROM [Jadwal_Praktik] WHERE jadwal_id = @jid AND aktif = 1`,
            { jid: input.jadwalId }
          )
        : await db.query<{ jadwal_id: string; tanggal: string; jam_mulai: string; jam_selesai: string; durasi_per_pasien: number; kuota_maks: number }>(
            `SELECT TOP 1 jadwal_id,
                    CONVERT(VARCHAR(10), tanggal, 23) AS tanggal,
                    CONVERT(VARCHAR(8), jam_mulai, 108) AS jam_mulai,
                    CONVERT(VARCHAR(8), jam_selesai, 108) AS jam_selesai,
                    ISNULL(durasi_per_pasien, 20) AS durasi_per_pasien,
                    kuota_maks
               FROM [Jadwal_Praktik]
              WHERE aktif = 1 AND tanggal >= CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00') AS DATE)
              ORDER BY tanggal ASC, jam_mulai ASC`
          );

      const jadwal = targetJadwalRes.recordset[0];
      let targetLayananId = input.layananId ?? null;
      if (!targetLayananId) {
        const layRes = await db.query<{ layanan_id: string }>(
          `SELECT TOP 1 layanan_id FROM [Layanan_Medis] WHERE aktif = 1 ORDER BY nama ASC`
        );
        targetLayananId = layRes.recordset[0]?.layanan_id ?? null;
      }

      if (jadwal?.jadwal_id && targetLayananId) {
        const createdRsv = await db.transaction(async (tx) => {
          await db.queryInTx(
            tx,
            `SELECT jadwal_id FROM [Jadwal_Praktik] WITH (UPDLOCK, HOLDLOCK) WHERE jadwal_id = @jid`,
            { jid: jadwal.jadwal_id }
          );

          const dupRes = await db.queryInTx<Record<string, unknown>>(
            tx,
            `SELECT TOP 1
                    r.reservasi_id, r.nomor_antrean, r.status,
                    CONVERT(VARCHAR(10), j.tanggal, 23) AS tanggal_antrean,
                    LEFT(CONVERT(VARCHAR(8), j.jam_mulai, 108), 5) AS jam_mulai,
                    LEFT(CONVERT(VARCHAR(8), j.jam_selesai, 108), 5) AS jam_selesai
               FROM [Reservasi] r WITH (UPDLOCK, HOLDLOCK)
               JOIN [Jadwal_Praktik] j ON j.jadwal_id = r.jadwal_id
              WHERE r.pasien_id = @pid
                AND r.status IN ('MENUNGGU', 'DIPANGGIL', 'DILAYANI')
                AND (
                  r.jadwal_id = @jid
                  OR (
                    CAST(j.tanggal AS DATE) = CAST(@tgl AS DATE)
                    AND CONVERT(VARCHAR(8), j.jam_mulai, 108) = @jamMulai
                    AND CONVERT(VARCHAR(8), j.jam_selesai, 108) = @jamSelesai
                  )
                )`,
            {
              pid: input.pasienId,
              jid: jadwal.jadwal_id,
              tgl: jadwal.tanggal,
              jamMulai: jadwal.jam_mulai,
              jamSelesai: jadwal.jam_selesai
            }
          );
          if (dupRes.recordset[0]) {
            throw ApiError.conflict(
              'Anda sudah memiliki antrean aktif pada sesi ini. Silakan gunakan reservasi yang sudah terdaftar.',
              { existing_reservasi: dupRes.recordset[0] },
              'ERR-RSV-04'
            );
          }

          const cntRes = await db.queryInTx<{ jml: number }>(
            tx,
            `SELECT COUNT(*) AS jml FROM [Reservasi] WITH (UPDLOCK, HOLDLOCK)
              WHERE jadwal_id = @jid AND status NOT IN ('BATAL', 'TIDAK_HADIR')`,
            { jid: jadwal.jadwal_id }
          );
          const terisi = Number(cntRes.recordset[0]?.jml ?? 0);
          if (terisi >= Number(jadwal.kuota_maks ?? 0)) {
            throw ApiError.fromCode('ERR-RSV-01');
          }

          const offset = terisi * (jadwal.durasi_per_pasien || 20);
          const rsvOut = await db.queryInTx<{ reservasi_id: string }>(
            tx,
            `INSERT INTO [Reservasi]
               (pasien_id, jadwal_id, layanan_id, estimasi_jam, status, metode_daftar, tanggal_antrean)
             OUTPUT INSERTED.reservasi_id
             VALUES (@pid, @jid, @lid,
                     DATEADD(MINUTE, @offset, CAST(@jam AS TIME(0))), 'MENUNGGU', 'MANUAL_ADMIN', CAST(@tgl AS DATE));`,
            {
              pid: input.pasienId,
              jid: jadwal.jadwal_id,
              lid: targetLayananId,
              offset,
              jam: jadwal.jam_mulai || '08:00:00',
              tgl: jadwal.tanggal
            }
          );
          const rid = rsvOut.recordset[0]?.reservasi_id;
          if (!rid) return undefined;

          await db.queryInTx(
            tx,
            `INSERT INTO [Reservasi_Riwayat]
               (riwayat_id, reservasi_id, pasien_id, aksi, jadwal_lama_id, jadwal_baru_id,
                tanggal_lama, tanggal_baru, status_lama, status_baru, alasan, staf_id, waktu)
             VALUES
               (@rwid, @rid, @pid, 'DIBUAT', NULL, @jid,
                NULL, CAST(@tgl AS DATE), NULL, 'MENUNGGU', N'Pendaftaran walk-in loket', NULL, SYSDATETIME())`,
            {
              rwid: randomUUID().toUpperCase(),
              rid,
              pid: input.pasienId,
              jid: jadwal.jadwal_id,
              tgl: jadwal.tanggal
            }
          );

          const rb = await db.queryInTx<{ reservasi_id: string; nomor_antrean: number }>(
            tx,
            `SELECT reservasi_id, nomor_antrean FROM [Reservasi] WHERE reservasi_id = @rid`,
            { rid }
          );
          return rb.recordset[0];
        });

        const createdRsvId = createdRsv?.reservasi_id;
        nomorAntrean = createdRsv?.nomor_antrean;
        if (createdRsvId) {
          await db.query(
            `UPDATE [Kunjungan]
                SET reservasi_id = COALESCE(reservasi_id, @rid),
                    tgl_masuk = CAST(@tgl AS DATE)
              WHERE kunjungan_id = @kid`,
            { kid: input.kunjunganId, rid: createdRsvId, tgl: jadwal.tanggal }
          );
          await db.query(
            `DECLARE @pEmail NVARCHAR(255) = (SELECT TOP 1 email FROM [Pasien] WHERE pasien_id = @pid);
             IF @pEmail IS NOT NULL AND LEN(LTRIM(RTRIM(@pEmail))) > 3
                AND NOT EXISTS (SELECT 1 FROM [Notifikasi_Log] WHERE reservasi_id = @rid AND jenis = 'PENGINGAT_RESERVASI')
             BEGIN
               DECLARE @tglStr VARCHAR(10) = (SELECT TOP 1 CONVERT(VARCHAR(10), tanggal, 105) FROM [Jadwal_Praktik] WHERE jadwal_id = @jid);
               DECLARE @jamStr VARCHAR(5) = (SELECT TOP 1 LEFT(CONVERT(VARCHAR(8), jam_mulai, 108), 5) FROM [Jadwal_Praktik] WHERE jadwal_id = @jid);
               DECLARE @layNama NVARCHAR(100) = ISNULL((SELECT TOP 1 nama FROM [Layanan_Medis] WHERE layanan_id = @lid), N'Pemeriksaan Kebidanan');
               INSERT INTO [Notifikasi_Log] (reservasi_id, jenis, tujuan, pesan, status, retry_count, waktu_kirim)
               VALUES (
                 @rid,
                 'PENGINGAT_RESERVASI',
                 @pEmail,
                 LEFT(N'Pengingat kunjungan ' + ISNULL(@tglStr, '-') + N' pukul ' + ISNULL(@jamStr, '08:00') + N' WIB (' + @layNama + N').', 500),
                 'ANTRE',
                 0,
                 SYSDATETIME()
               );
             END`,
            {
              pid: input.pasienId,
              rid: createdRsvId,
              jid: jadwal.jadwal_id,
              lid: targetLayananId
            }
          );
          if (process.env.NODE_ENV !== 'test') {
            const { flushQueue } = await import('../jobs/cron');
            void flushQueue();
          }
        }
      }

      if (targetLayananId) {
        await db.query(
          `DECLARE @tglTerbit DATE = COALESCE(
             CAST(@tglJadwal AS DATE),
             (SELECT TOP 1 COALESCE(j.tanggal, r.tanggal_antrean, k.tgl_masuk)
                FROM [Kunjungan] k
                LEFT JOIN [Reservasi] r ON r.reservasi_id = k.reservasi_id
                LEFT JOIN [Jadwal_Praktik] j ON j.jadwal_id = r.jadwal_id
               WHERE k.kunjungan_id = @kid),
             CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00') AS DATE)
           );
           DECLARE @tid UNIQUEIDENTIFIER = (SELECT TOP 1 tagihan_id FROM [Tagihan] WHERE kunjungan_id = @kid);
           IF @tid IS NULL
           BEGIN
             DECLARE @tOut TABLE (tagihan_id UNIQUEIDENTIFIER);
             INSERT INTO [Tagihan] (kunjungan_id, total_tagihan, total_dibayar, status, tgl_terbit)
             OUTPUT INSERTED.tagihan_id INTO @tOut
             VALUES (@kid, 0, 0, 'BELUM_LUNAS', @tglTerbit);
             SELECT TOP 1 @tid = tagihan_id FROM @tOut;
           END
           IF @tid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM [Tagihan_Rincian] WHERE tagihan_id = @tid AND layanan_id = @lid)
           BEGIN
             DECLARE @hrg DECIMAL(18,2) = ISNULL((
               SELECT TOP 1 harga FROM [Harga_Layanan]
                WHERE layanan_id = @lid
                  AND (berlaku_sampai IS NULL OR berlaku_sampai >= CAST(SYSDATETIME() AS DATE))
                ORDER BY berlaku_dari DESC
             ), 0);
             INSERT INTO [Tagihan_Rincian] (tagihan_id, layanan_id, obat_id, paket_id, qty, harga_satuan, subtotal)
             VALUES (@tid, @lid, NULL, NULL, 1, @hrg, @hrg);
             DECLARE @tot DECIMAL(18,2) = ISNULL((SELECT SUM(subtotal) FROM [Tagihan_Rincian] WHERE tagihan_id = @tid), 0);
             UPDATE [Tagihan] SET total_tagihan = @tot WHERE tagihan_id = @tid;
           END`,
          { kid: input.kunjunganId, lid: targetLayananId, tglJadwal: jadwal?.tanggal ?? null }
        );
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        throw err;
      }
      const sqlNum = (err as { number?: number; originalError?: { number?: number } })?.number ??
        (err as { originalError?: { number?: number } })?.originalError?.number;
      if (sqlNum === 2601 || sqlNum === 2627) {
        throw ApiError.conflict(
          'Anda sudah memiliki antrean aktif pada sesi ini. Silakan gunakan reservasi yang sudah terdaftar.',
          null,
          'ERR-RSV-04'
        );
      }
      // Tetap lanjutkan walk-in hanya bila sinkronisasi opsional non-bisnis gagal
    }
    return { nomor_antrean: nomorAntrean };
  }

  async listPasien(limit: number, term: string | null): Promise<Record<string, unknown>[]> {
    const paged = await this.listPasienPaged({ page: 1, limit, term });
    return paged.rows;
  }

  async listPasienPaged(input: {
    page: number;
    limit: number;
    term: string | null;
    sortBy?: string;
    sortDir?: string;
  }): Promise<{ rows: Record<string, unknown>[]; total: number }> {
    const offset = (input.page - 1) * input.limit;
    const sortMap: Record<string, string> = {
      nama: 'p.nama',
      no_rm: 'p.no_rm',
      tgl_lahir: 'p.tgl_lahir',
      created_at: 'p.created_at'
    };
    const orderCol = sortMap[input.sortBy ?? 'nama'] ?? 'p.nama';
    const orderDir = String(input.sortDir ?? 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const countRes = await db.query<{ total: number }>(
      `SELECT COUNT(*) AS total
         FROM [Pasien] p
        WHERE @term IS NULL OR p.nama LIKE @term OR p.nik LIKE @term OR p.no_rm LIKE @term`,
      { term: input.term }
    );
    const total = Number(countRes.recordset[0]?.total ?? 0);

    const result = await db.query<Record<string, unknown>>(
      `SELECT p.pasien_id, p.no_rm, RTRIM(p.nik) AS nik, p.nama, p.jenis_kelamin,
              CONVERT(VARCHAR(10), p.tgl_lahir, 23) AS tgl_lahir,
              p.tempat_lahir, p.alamat, p.no_telepon, p.email,
              p.province_id, p.regency_id, p.district_id, p.village_id,
              p.street_address, p.house_number, p.rt, p.rw, p.postal_code,
              CASE WHEN EXISTS (SELECT 1 FROM [Alergi_Kondisi] a WHERE a.pasien_id = p.pasien_id AND a.aktif = 1)
                   THEN 1 ELSE 0 END AS red_flag
         FROM [Pasien] p
        WHERE @term IS NULL OR p.nama LIKE @term OR p.nik LIKE @term OR p.no_rm LIKE @term
        ORDER BY ${orderCol} ${orderDir}
       OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
      { offset, limit: input.limit, term: input.term }
    );
    return { rows: result.recordset, total };
  }

  async findById(id: string): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT p.*, RTRIM(p.nik) AS nik, CONVERT(VARCHAR(10), p.tgl_lahir, 23) AS tgl_lahir,
              wp.nama AS province_name, wr.nama AS regency_name,
              wd.nama AS district_name, wv.nama AS village_name
         FROM [Pasien] p
         LEFT JOIN dbo.[Wilayah_Provinsi] wp ON wp.province_id = p.province_id
         LEFT JOIN dbo.[Wilayah_Kabupaten] wr ON wr.regency_id = p.regency_id
         LEFT JOIN dbo.[Wilayah_Kecamatan] wd ON wd.district_id = p.district_id
         LEFT JOIN dbo.[Wilayah_Kelurahan] wv ON wv.village_id = p.village_id
        WHERE p.pasien_id = @id`,
      { id }
    );
    return result.recordset[0];
  }

  async listAlergi(id: string): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP 100 a.*, k.tgl_masuk AS kunjungan_tanggal, k.created_at AS kunjungan_waktu
         FROM [Alergi_Kondisi] a
         LEFT JOIN [Kunjungan] k ON k.kunjungan_id = a.kunjungan_id
        WHERE a.pasien_id = @id
        ORDER BY a.created_at DESC`,
      { id }
    );
    return result.recordset;
  }

  async listKunjungan(id: string): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP 50 * FROM [Kunjungan] WHERE pasien_id = @id ORDER BY tgl_masuk DESC`,
      { id }
    );
    return result.recordset;
  }

  async listKehamilan(id: string): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP 100 * FROM [Kehamilan] WHERE pasien_id = @id ORDER BY hpht DESC`,
      { id }
    );
    return result.recordset;
  }

  async createAlergi(
    pasienId: string,
    body: AlergiInput,
    dicatatOleh: string | null
  ): Promise<Record<string, unknown> | undefined> {
    const result = await db.query<Record<string, unknown>>(
      `INSERT INTO [Alergi_Kondisi] (pasien_id, obat_id, dicatat_oleh, kategori, nama, keterangan, aktif)
       OUTPUT INSERTED.*
       VALUES (@pasien_id, @obat_id, @dicatat_oleh, @kategori, @nama, @keterangan, 1)`,
      {
        pasien_id: pasienId,
        obat_id: body.obat_id ?? null,
        dicatat_oleh: dicatatOleh,
        kategori: body.kategori,
        nama: body.nama,
        keterangan: body.keterangan ?? null
      }
    );
    return result.recordset[0];
  }

  async updateAlergi(
    id: string,
    values: Record<string, unknown>
  ): Promise<Record<string, unknown> | undefined> {
    const keys = Object.keys(values);
    if (keys.length === 0) {
      return undefined;
    }
    for (const key of keys) {
      if (!ALERGI_COLUMNS.includes(key as (typeof ALERGI_COLUMNS)[number])) {
        throw new Error(`Kolom alergi tidak valid: ${key}`);
      }
    }
    const assignments = keys.map((key) => `${key} = @${key}`).join(', ');
    const result = await db.query<Record<string, unknown>>(
      `UPDATE [Alergi_Kondisi] SET ${assignments} OUTPUT INSERTED.* WHERE alergi_id = @id`,
      { ...values, id }
    );
    return result.recordset[0];
  }

  async createCatatanKeperawatan(input: {
    kunjunganId?: string;
    stafId: string | null;
    isi: string;
  }): Promise<void> {
    await db.query(
      `INSERT INTO [Catatan_Keperawatan] (kunjungan_id, staf_id, jenis, isi, waktu)
       VALUES (@kunjungan_id, @staf_id, 'KONFIRMASI_RED_FLAG', @isi, SYSDATETIME())`,
      {
        kunjungan_id: input.kunjunganId,
        staf_id: input.stafId,
        isi: input.isi
      }
    );
  }

  async listKunjunganExport(id: string): Promise<Record<string, unknown>[]> {
    const result = await db.query<Record<string, unknown>>(
      `SELECT TOP 100 k.kunjungan_id, k.tgl_masuk, k.tgl_keluar, k.status,
              (SELECT d.kode_icd + ' - ' + d.nama AS diagnosa
                 FROM [Kunjungan_Diagnosa] kd
                 JOIN [Diagnosa] d ON d.diagnosa_id = kd.diagnosa_id
                WHERE kd.kunjungan_id = k.kunjungan_id
                FOR JSON PATH) AS diagnosa
         FROM [Kunjungan] k
        WHERE k.pasien_id = @id
        ORDER BY k.tgl_masuk DESC`,
      { id }
    );
    return result.recordset;
  }

  async resolvePasienIdFromAkun(akunId: string): Promise<string | null> {
    const res = await db.query<{ pasien_id: string }>(
      `SELECT TOP 1 a.pasien_id
         FROM [Akun_Pengguna] a
        WHERE TRY_CAST(a.akun_id AS VARCHAR(50)) = @aid
          AND a.pasien_id IS NOT NULL`,
      { aid: akunId }
    );
    return res.recordset[0]?.pasien_id ?? null;
  }

  async getPortalRingkasan(pasienId: string): Promise<Record<string, unknown>> {
    const profil = await this.findById(pasienId);
    const reservasiRes = await db.query<Record<string, unknown>>(
      `SELECT TOP 25 r.reservasi_id, r.nomor_antrean, r.status, r.metode_daftar,
              CONVERT(VARCHAR(5), r.estimasi_jam, 108) AS estimasi_jam,
              CONVERT(VARCHAR(10), COALESCE(r.tanggal_antrean, j.tanggal), 23) AS tanggal,
              CONVERT(VARCHAR(5), j.jam_mulai, 108) AS jam_mulai,
              CONVERT(VARCHAR(5), j.jam_selesai, 108) AS jam_selesai,
              l.nama AS nama_layanan,
              u.nama AS nama_unit,
              s.nama AS nama_dokter,
              rg.nama AS nama_ruangan
         FROM [Reservasi] r
         LEFT JOIN [Jadwal_Praktik] j ON j.jadwal_id = r.jadwal_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = r.layanan_id
         LEFT JOIN [Unit_Pelayanan] u ON u.unit_id = j.unit_id
         LEFT JOIN [Staf] s ON s.staf_id = j.staf_id
         LEFT JOIN [Ruangan] rg ON rg.ruangan_id = j.ruangan_id
        WHERE r.pasien_id = @id
        ORDER BY COALESCE(r.tanggal_antrean, j.tanggal) DESC, r.nomor_antrean DESC`,
      { id: pasienId }
    );

    const kunjunganRes = await db.query<Record<string, unknown>>(
      `SELECT TOP 25 k.kunjungan_id, k.jenis_kunjungan, k.status, k.cara_keluar,
              CONVERT(VARCHAR(10), k.tgl_masuk, 23) AS tgl_masuk,
              CONVERT(VARCHAR(10), k.tgl_keluar, 23) AS tgl_keluar,
              u.nama AS nama_unit,
              s.nama AS nama_dpjp,
              pj.nama AS nama_penjamin,
              pm.keluhan, pm.asesmen, pm.rencana,
              tv.sistolik, tv.diastolik, tv.suhu, tv.nadi, tv.spo2
         FROM [Kunjungan] k
         LEFT JOIN [Unit_Pelayanan] u ON u.unit_id = k.unit_id
         LEFT JOIN [Staf] s ON s.staf_id = k.dpjp_staf_id
         LEFT JOIN [Penjamin] pj ON pj.penjamin_id = k.penjamin_id
         OUTER APPLY (
           SELECT TOP 1 pemeriksaan_id, keluhan, asesmen, rencana
             FROM [Pemeriksaan] p
            WHERE p.kunjungan_id = k.kunjungan_id
            ORDER BY p.waktu DESC
         ) pm
         OUTER APPLY (
           SELECT TOP 1 sistolik, diastolik, suhu, nadi, spo2
             FROM [Tanda_Vital] v
            WHERE v.pemeriksaan_id = pm.pemeriksaan_id
            ORDER BY v.waktu DESC
         ) tv
        WHERE k.pasien_id = @id
        ORDER BY k.tgl_masuk DESC, k.created_at DESC`,
      { id: pasienId }
    );

    const penunjangRes = await db.query<Record<string, unknown>>(
      `SELECT TOP 30 o.order_id, o.jenis, o.waktu_order,
              d.order_detail_id, d.status AS status_detail,
              l.nama AS nama_layanan,
              (
                SELECT pl.nama AS parameter, hl.nilai, pl.satuan, hl.flag
                  FROM [Hasil_Lab] hl
                  LEFT JOIN [Parameter_Lab] pl ON pl.parameter_id = hl.parameter_id
                 WHERE hl.order_detail_id = d.order_detail_id
                 FOR JSON PATH
              ) AS hasil_lab_json,
              hr.temuan AS hasil_rad_temuan,
              hr.kesan AS hasil_rad_kesan
         FROM [Order_Penunjang_Detail] d
         JOIN [Order_Penunjang] o ON o.order_id = d.order_id
         JOIN [Kunjungan] k ON k.kunjungan_id = o.kunjungan_id
         LEFT JOIN [Layanan_Medis] l ON l.layanan_id = d.layanan_id
         OUTER APPLY (
           SELECT TOP 1 temuan, kesan
             FROM [Hasil_Radiologi] r
            WHERE r.order_detail_id = d.order_detail_id
            ORDER BY r.waktu DESC
         ) hr
        WHERE k.pasien_id = @id
        ORDER BY o.waktu_order DESC`,
      { id: pasienId }
    );

    const tagihanRes = await db.query<Record<string, unknown>>(
      `SELECT TOP 20 t.tagihan_id, t.total_tagihan, t.total_dibayar, t.status,
              CONVERT(VARCHAR(10), t.tgl_terbit, 23) AS tgl_terbit,
              k.jenis_kunjungan, u.nama AS nama_unit
         FROM [Tagihan] t
         JOIN [Kunjungan] k ON k.kunjungan_id = t.kunjungan_id
         LEFT JOIN [Unit_Pelayanan] u ON u.unit_id = k.unit_id
        WHERE k.pasien_id = @id
        ORDER BY t.tgl_terbit DESC`,
      { id: pasienId }
    );

    return {
      profil: profil ?? null,
      reservasi: reservasiRes.recordset,
      kunjungan: kunjunganRes.recordset,
      penunjang: penunjangRes.recordset,
      tagihan: tagihanRes.recordset
    };
  }
}

export default PasienRepository;
