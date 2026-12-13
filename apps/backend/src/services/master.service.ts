import ApiError from '../errors/ApiError';
import { paginate } from '../validation/common';
import MasterRepository from '../repositories/master.repository';
import WilayahService from './wilayah.service';
import type { MasterDefinition } from '../validation/master';

export class MasterService {
  private readonly repository: MasterRepository;
  private readonly wilayahService: WilayahService;

  constructor(private readonly definition: MasterDefinition) {
    this.repository = new MasterRepository(definition.config);
    this.wilayahService = new WilayahService();
  }

  list(limit?: number, offset?: number): Promise<Record<string, unknown>[]> {
    return this.repository.list(paginate(limit, 100, 500), offset ?? 0);
  }

  async listPaged(input: { page?: number; limit?: number; offset?: number; q?: string; search?: string }): Promise<{
    rows: Record<string, unknown>[];
    meta: { current_page: number; per_page: number; total: number; last_page: number; page: number; limit: number; total_pages: number };
  }> {
    const perPage = paginate(input.limit, 100, 500);
    const page = input.page && input.page >= 1 ? Math.trunc(input.page) : Math.floor((input.offset ?? 0) / perPage) + 1;
    const offset = input.page && input.page >= 1 ? (page - 1) * perPage : Math.max(0, Number(input.offset ?? 0));
    const search = input.search ?? input.q ?? null;
    const { rows, total } = await this.repository.listPaged(perPage, offset, search);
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

  create(
    body: Record<string, unknown>,
    auth?: { akunId?: string; peran?: string }
  ): Promise<Record<string, unknown> | undefined> {
    const values = this.pick(body);
    if (Object.keys(values).length === 0) {
      throw ApiError.validation('Body tidak berisi kolom yang valid');
    }

    if (this.definition.path === '/staf') {
      return this.createStafAsync(values);
    }

    if (this.definition.path !== '/layanan') {
      return this.repository.create(values);
    }

    return this.createLayananAsync(values, auth);
  }

  private async createStafAsync(values: Record<string, unknown>): Promise<Record<string, unknown> | undefined> {
    const resolved = await this.wilayahService.resolveAndValidateAddress(
      {
        province_id: values.province_id as string | null | undefined,
        regency_id: values.regency_id as string | null | undefined,
        district_id: values.district_id as string | null | undefined,
        village_id: values.village_id as string | null | undefined,
        street_address: values.street_address as string | null | undefined,
        house_number: values.house_number as string | null | undefined,
        rt: values.rt as string | null | undefined,
        rw: values.rw as string | null | undefined,
        postal_code: values.postal_code as string | null | undefined,
        alamat: values.alamat as string | null | undefined
      },
      { allowLegacyOnly: true }
    );
    Object.assign(values, resolved);
    return this.repository.create(values);
  }

  private async createLayananAsync(
    values: Record<string, unknown>,
    auth?: { akunId?: string; peran?: string }
  ): Promise<Record<string, unknown> | undefined> {
    const namaClean = String(values.nama ?? '').trim();
    if (!namaClean || namaClean.length > 100) {
      throw ApiError.validation('Nama layanan wajib diisi dan maksimal 100 karakter.');
    }
    values.nama = namaClean;

    if (typeof this.repository.findLayananByNameInsensitive === 'function') {
      const dup = await this.repository.findLayananByNameInsensitive(namaClean);
      if (dup) {
        throw ApiError.conflict(`Nama layanan "${namaClean}" sudah terdaftar (tidak boleh ganda).`);
      }
    }

    if (!values.unit_id && typeof this.repository.findDefaultUnitId === 'function') {
      const unitId = await this.repository.findDefaultUnitId();
      if (unitId) values.unit_id = unitId;
    }
    if (!values.kode || String(values.kode).trim() === '') {
      values.kode = `LAY-${Date.now().toString().slice(-6)}`;
    }
    if (!values.satuan) values.satuan = 'Kali';
    if (!values.kode_icd9) values.kode_icd9 = '-';
    if (values.aktif === undefined) values.aktif = true;

    const created = await this.repository.create(values);
    if (created && typeof this.repository.recordAudit === 'function') {
      await this.repository.recordAudit(
        auth?.akunId,
        auth?.peran ?? 'ADMIN',
        'CREATE_LAYANAN',
        'Layanan_Medis',
        String(created.layanan_id ?? ''),
        `Tambah layanan: ${String(created.nama ?? '')}`
      );
    }
    return created;
  }

  async update(
    id: string,
    body: Record<string, unknown>,
    auth?: { akunId?: string; peran?: string }
  ): Promise<Record<string, unknown>> {
    const values = this.pick(body);
    if (Object.keys(values).length === 0) {
      throw ApiError.validation('Tidak ada perubahan');
    }

    if (this.definition.path === '/staf') {
      const hasAddressField = [
        'province_id',
        'regency_id',
        'district_id',
        'village_id',
        'street_address',
        'house_number',
        'rt',
        'rw',
        'postal_code',
        'alamat'
      ].some((k) => k in values);
      if (hasAddressField) {
        const existing = await this.repository.findById(id);
        const resolved = await this.wilayahService.resolveAndValidateAddress(
          {
            province_id:
              'province_id' in values ? (values.province_id as string | null) : (existing?.province_id as string | null),
            regency_id:
              'regency_id' in values ? (values.regency_id as string | null) : (existing?.regency_id as string | null),
            district_id:
              'district_id' in values ? (values.district_id as string | null) : (existing?.district_id as string | null),
            village_id:
              'village_id' in values ? (values.village_id as string | null) : (existing?.village_id as string | null),
            street_address:
              'street_address' in values
                ? (values.street_address as string | null)
                : (existing?.street_address as string | null),
            house_number:
              'house_number' in values ? (values.house_number as string | null) : (existing?.house_number as string | null),
            rt: 'rt' in values ? (values.rt as string | null) : (existing?.rt as string | null),
            rw: 'rw' in values ? (values.rw as string | null) : (existing?.rw as string | null),
            postal_code:
              'postal_code' in values ? (values.postal_code as string | null) : (existing?.postal_code as string | null),
            alamat: 'alamat' in values ? (values.alamat as string | null) : (existing?.alamat as string | null)
          },
          { allowLegacyOnly: true }
        );
        Object.assign(values, resolved);
      }
    }

    if (this.definition.path === '/layanan' && values.nama !== undefined) {
      const namaClean = String(values.nama).trim();
      if (!namaClean || namaClean.length > 100) {
        throw ApiError.validation('Nama layanan wajib diisi dan maksimal 100 karakter.');
      }
      values.nama = namaClean;
      if (typeof this.repository.findLayananByNameInsensitive === 'function') {
        const dup = await this.repository.findLayananByNameInsensitive(namaClean, id);
        if (dup) {
          throw ApiError.conflict(`Nama layanan "${namaClean}" sudah terdaftar (tidak boleh ganda).`);
        }
      }
    }

    const row = await this.repository.update(id, values);
    if (!row) {
      throw ApiError.notFound('Data tidak ditemukan');
    }
    if (this.definition.path === '/layanan' && typeof this.repository.recordAudit === 'function') {
      await this.repository.recordAudit(
        auth?.akunId,
        auth?.peran ?? 'ADMIN',
        'UPDATE_LAYANAN',
        'Layanan_Medis',
        id,
        `Ubah layanan: ${String(row.nama ?? id)}`
      );
    }
    return row;
  }

  async remove(
    id: string,
    auth?: { akunId?: string; peran?: string }
  ): Promise<{ mode: 'DELETED' | 'DEACTIVATED'; row: Record<string, unknown>; message: string }> {
    if (this.definition.path !== '/layanan' || typeof this.repository.deleteLayananSmart !== 'function') {
      throw ApiError.validation('Penghapusan tidak didukung untuk resource ini');
    }
    const result = await this.repository.deleteLayananSmart(id);
    if (!result) {
      throw ApiError.notFound('Layanan tidak ditemukan');
    }
    if (typeof this.repository.recordAudit === 'function') {
      await this.repository.recordAudit(
        auth?.akunId,
        auth?.peran ?? 'ADMIN',
        result.mode === 'DELETED' ? 'DELETE_LAYANAN' : 'DEACTIVATE_LAYANAN',
        'Layanan_Medis',
        id,
        result.message
      );
    }
    return result;
  }

  private pick(body: Record<string, unknown>): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    for (const column of this.definition.config.columns) {
      if (body[column] !== undefined) {
        values[column] = body[column];
      }
    }
    return values;
  }
}

export default MasterService;
