import ApiError from '../errors/ApiError';
import { paginate } from '../validation/common';
import PasienRepository from '../repositories/pasien.repository';
import WilayahService from './wilayah.service';
import type {
  AlergiBody,
  AlergiUpdateBody,
  KonfirmasiRedFlagBody,
  PasienSearchInput,
  UpdatePasienBody,
  WalkInBody
} from '../validation/pasien';

export class PasienService {
  constructor(
    private readonly repository: PasienRepository = new PasienRepository(),
    private readonly wilayahService: WilayahService = new WilayahService()
  ) {}

  listIdentitas(limit?: number, q?: string): Promise<Record<string, unknown>[]> {
    const term = q ? `%${q}%` : null;
    return this.repository.searchIdentitas(paginate(limit, 50, 200), term);
  }

  async listIdentitasPaged(input: PasienSearchInput): Promise<{
    rows: Record<string, unknown>[];
    meta: { current_page: number; per_page: number; total: number; last_page: number; page: number; limit: number; total_pages: number };
  }> {
    const page = Math.max(1, Number(input.page ?? 1));
    const perPage = paginate(input.limit, 10, 200);
    const rawSearch = (input.search ?? input.q ?? '').trim();
    const term = rawSearch ? `%${rawSearch}%` : null;

    const { rows, total } = await this.repository.searchIdentitasPaged({
      page,
      limit: perPage,
      term,
      sortBy: input.sort_by,
      sortDir: input.sort_dir
    });
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    return {
      rows,
      meta: {
        current_page: page,
        per_page: perPage,
        total,
        last_page: lastPage,
        page,
        limit: perPage,
        total_pages: lastPage
      }
    };
  }

  async walkIn(body: WalkInBody): Promise<{ pasien_id: string; kunjungan_id: string | null }> {
    const resolvedAddress = await this.wilayahService.resolveAndValidateAddress(
      {
        province_id: body.province_id,
        regency_id: body.regency_id,
        district_id: body.district_id,
        village_id: body.village_id,
        street_address: body.street_address,
        house_number: body.house_number,
        rt: body.rt,
        rw: body.rw,
        postal_code: body.postal_code,
        alamat: body.alamat
      },
      { allowLegacyOnly: true }
    );
    const hasStructured = Boolean(
      resolvedAddress.province_id ||
        resolvedAddress.regency_id ||
        resolvedAddress.district_id ||
        resolvedAddress.village_id ||
        resolvedAddress.street_address ||
        resolvedAddress.house_number ||
        resolvedAddress.rt ||
        resolvedAddress.rw ||
        resolvedAddress.postal_code
    );
    const walkInPayload = hasStructured
      ? {
          ...body,
          alamat: resolvedAddress.alamat || body.alamat || '',
          province_id: resolvedAddress.province_id,
          regency_id: resolvedAddress.regency_id,
          district_id: resolvedAddress.district_id,
          village_id: resolvedAddress.village_id,
          street_address: resolvedAddress.street_address,
          house_number: resolvedAddress.house_number,
          rt: resolvedAddress.rt,
          rw: resolvedAddress.rw,
          postal_code: resolvedAddress.postal_code
        }
      : {
          ...body,
          alamat: resolvedAddress.alamat || body.alamat || ''
        };

    let pasienId = body.pasien_id ?? (await this.repository.findByNik(body.nik));
    if (body.tanpa_kunjungan) {
      if (pasienId) {
        throw ApiError.conflict('NIK pasien sudah terdaftar di database');
      }
      pasienId = await this.repository.createPasien(walkInPayload);
      if (!pasienId) {
        throw ApiError.internal('Gagal membuat data pasien');
      }
      return { pasien_id: pasienId, kunjungan_id: null };
    }

    if (!pasienId) {
      pasienId = await this.repository.createPasien(walkInPayload);
    } else if (typeof this.repository.syncPasienIdentitas === 'function') {
      await this.repository.syncPasienIdentitas(pasienId, walkInPayload);
    }
    if (!pasienId) {
      throw ApiError.internal('Gagal membuat data pasien');
    }

    if (
      (body.layanan_id || body.jadwal_id) &&
      typeof this.repository.cekReservasiAktifUntukWalkIn === 'function'
    ) {
      await this.repository.cekReservasiAktifUntukWalkIn(pasienId, body.jadwal_id);
    }

    const dpjp = body.dpjp_staf_id ?? (await this.repository.findDokterAktif());
    if (!dpjp) {
      throw ApiError.badRequest('Tidak ada dokter aktif untuk dijadikan DPJP');
    }

    const penjamin = body.penjamin_id ?? (await this.repository.findPenjaminPertama());
    if (!penjamin) {
      throw ApiError.badRequest('Tidak ada penjamin terdaftar');
    }

    const kunjunganId = await this.repository.createKunjungan({
      pasienId,
      unitId: body.unit_id as string,
      dpjpId: dpjp,
      penjaminId: penjamin,
      jenis: body.jenis_kunjungan
    });

    if (
      kunjunganId &&
      (body.layanan_id || body.jadwal_id) &&
      typeof this.repository.syncWalkInReservasiDanTagihan === 'function'
    ) {
      const extra = await this.repository.syncWalkInReservasiDanTagihan({
        pasienId,
        kunjunganId,
        layananId: body.layanan_id,
        jadwalId: body.jadwal_id
      });
      if (extra.nomor_antrean !== undefined) {
        return {
          pasien_id: pasienId,
          kunjungan_id: kunjunganId,
          nomor_antrean: extra.nomor_antrean
        } as { pasien_id: string; kunjungan_id: string | null };
      }
    }

    return { pasien_id: pasienId, kunjungan_id: kunjunganId };
  }

  list(limit?: number, q?: string): Promise<Record<string, unknown>[]> {
    const term = q ? `%${q}%` : null;
    return this.repository.listPasien(paginate(limit, 50, 200), term);
  }

  async listPaged(input: PasienSearchInput): Promise<{
    rows: Record<string, unknown>[];
    meta: { current_page: number; per_page: number; total: number; last_page: number; page: number; limit: number; total_pages: number };
  }> {
    const page = Math.max(1, Number(input.page ?? 1));
    const perPage = paginate(input.limit, 10, 200);
    const rawSearch = (input.search ?? input.q ?? '').trim();
    const term = rawSearch ? `%${rawSearch}%` : null;
    const { rows, total } = await this.repository.listPasienPaged({
      page,
      limit: perPage,
      term,
      sortBy: input.sort_by,
      sortDir: input.sort_dir
    });
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    return {
      rows,
      meta: {
        current_page: page,
        per_page: perPage,
        total,
        last_page: lastPage,
        page,
        limit: perPage,
        total_pages: lastPage
      }
    };
  }

  async updatePasien(id: string, body: UpdatePasienBody): Promise<Record<string, unknown>> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw ApiError.notFound('Data pasien tidak ditemukan.');
    }

    if (body.nik !== undefined) {
      const cleanNik = body.nik.trim();
      const dupId = await this.repository.findByNikExcluding(cleanNik, id);
      if (dupId) {
        throw ApiError.conflict('NIK sudah terdaftar pada pasien lain.');
      }
    }

    const fields: Record<string, unknown> = {};
    if (body.nik !== undefined) fields.nik = body.nik.trim();
    if (body.nama !== undefined) fields.nama = body.nama.trim();
    if (body.jenis_kelamin !== undefined) {
      const rawJk = body.jenis_kelamin.trim().toUpperCase();
      fields.jenis_kelamin = rawJk === 'L' || rawJk.startsWith('LAKI') ? 'L' : 'P';
    }
    if (body.tgl_lahir !== undefined) fields.tgl_lahir = body.tgl_lahir;
    if (body.tempat_lahir !== undefined) fields.tempat_lahir = body.tempat_lahir?.trim() || null;
    if (body.no_telepon !== undefined) fields.no_telepon = body.no_telepon.trim().slice(0, 16);
    if (body.gol_darah !== undefined) fields.gol_darah = body.gol_darah?.trim() || null;
    if (body.status_pernikahan !== undefined) fields.status_pernikahan = body.status_pernikahan?.trim() || null;
    if (body.pekerjaan !== undefined) fields.pekerjaan = body.pekerjaan?.trim() || null;
    if (body.email !== undefined) fields.email = body.email;
    if (body.jenis_pembayaran !== undefined) fields.jenis_pembayaran = body.jenis_pembayaran;

    const hasAddressChange =
      body.province_id !== undefined ||
      body.regency_id !== undefined ||
      body.district_id !== undefined ||
      body.village_id !== undefined ||
      body.street_address !== undefined ||
      body.house_number !== undefined ||
      body.rt !== undefined ||
      body.rw !== undefined ||
      body.postal_code !== undefined ||
      body.alamat !== undefined;

    if (hasAddressChange) {
      const resolved = await this.wilayahService.resolveAndValidateAddress(
        {
          province_id: body.province_id !== undefined ? body.province_id : (existing.province_id as string | null),
          regency_id: body.regency_id !== undefined ? body.regency_id : (existing.regency_id as string | null),
          district_id: body.district_id !== undefined ? body.district_id : (existing.district_id as string | null),
          village_id: body.village_id !== undefined ? body.village_id : (existing.village_id as string | null),
          street_address:
            body.street_address !== undefined ? body.street_address : (existing.street_address as string | null),
          house_number:
            body.house_number !== undefined ? body.house_number : (existing.house_number as string | null),
          rt: body.rt !== undefined ? body.rt : (existing.rt as string | null),
          rw: body.rw !== undefined ? body.rw : (existing.rw as string | null),
          postal_code: body.postal_code !== undefined ? body.postal_code : (existing.postal_code as string | null),
          alamat: body.alamat !== undefined ? body.alamat : (existing.alamat as string | null)
        },
        { allowLegacyOnly: true }
      );
      fields.province_id = resolved.province_id;
      fields.regency_id = resolved.regency_id;
      fields.district_id = resolved.district_id;
      fields.village_id = resolved.village_id;
      fields.street_address = resolved.street_address;
      fields.house_number = resolved.house_number;
      fields.rt = resolved.rt;
      fields.rw = resolved.rw;
      fields.postal_code = resolved.postal_code;
      fields.alamat = resolved.alamat;
    }

    const updated = await this.repository.updatePasien(id, fields);
    if (!updated) {
      throw ApiError.notFound('Data pasien tidak ditemukan.');
    }
    return updated;
  }

  async rmeDetail(id: string): Promise<Record<string, unknown>> {
    const pasien = await this.repository.findById(id);
    if (!pasien) {
      throw ApiError.fromCode('ERR-RME-04');
    }
    const [alergi, kunjungan, kehamilan] = await Promise.all([
      this.repository.listAlergi(id),
      this.repository.listKunjungan(id),
      this.repository.listKehamilan(id)
    ]);
    return { pasien, alergi, kunjungan, kehamilan };
  }

  async addAlergi(
    id: string,
    body: AlergiBody,
    dicatatOleh: string | null
  ): Promise<Record<string, unknown>> {
    if (!dicatatOleh) {
      throw ApiError.validation('Validasi gagal', [
        { path: ['dicatat_oleh'], message: 'Akun ini tidak terhubung ke data staf' }
      ]);
    }
    const row = await this.repository.createAlergi(id, body, dicatatOleh);
    if (!row) {
      throw ApiError.internal('Gagal menyimpan alergi');
    }
    return row;
  }

  async updateAlergi(id: string, body: AlergiUpdateBody): Promise<Record<string, unknown>> {
    if (Object.keys(body).length === 0) {
      throw ApiError.validation('Tidak ada perubahan');
    }
    const row = await this.repository.updateAlergi(id, body as Record<string, unknown>);
    if (!row) {
      throw ApiError.notFound('Data alergi tidak ditemukan');
    }
    return row;
  }

  async konfirmasiRedFlag(
    id: string,
    body: KonfirmasiRedFlagBody,
    auth: { stafId: string | null; akunId: string } | undefined
  ): Promise<Record<string, unknown>> {
    if (body.kunjungan_id) {
      await this.repository.createCatatanKeperawatan({
        kunjunganId: body.kunjungan_id,
        stafId: auth?.stafId ?? null,
        isi: body.catatan ?? 'Tenaga klinis mengonfirmasi pembacaan red-flag pasien'
      });
    }
    return { pasien_id: id, dikonfirmasi: true, oleh: auth?.akunId ?? null };
  }

  async exportRme(id: string): Promise<Record<string, unknown>> {
    const pasien = await this.repository.findById(id);
    if (!pasien) {
      throw ApiError.fromCode('ERR-RME-04');
    }
    const kunjungan = await this.repository.listKunjunganExport(id);
    return { pasien, kunjungan, format: 'JSON' };
  }

  async portalRingkasan(auth: { akunId: string; pasienId?: string | null } | undefined): Promise<Record<string, unknown>> {
    let pasienId = auth?.pasienId ?? null;
    if (!pasienId && auth?.akunId) {
      pasienId = await this.repository.resolvePasienIdFromAkun(auth.akunId);
    }
    if (!pasienId) {
      return {
        profil: null,
        reservasi: [],
        kunjungan: [],
        penunjang: [],
        tagihan: []
      };
    }
    return this.repository.getPortalRingkasan(pasienId);
  }
}

export default PasienService;
