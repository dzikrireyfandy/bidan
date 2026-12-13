import ApiError from '../errors/ApiError';
import WilayahRepository, { type WilayahHierarchyNames, type WilayahItem } from '../repositories/wilayah.repository';
import { formatStructuredAddress, validateNoRegionDuplication } from '../utils/address';

export interface StructuredAddressPayload {
  province_id?: string | null;
  regency_id?: string | null;
  district_id?: string | null;
  village_id?: string | null;
  street_address?: string | null;
  house_number?: string | null;
  rt?: string | null;
  rw?: string | null;
  postal_code?: string | null;
  alamat?: string | null;
}

export interface ResolvedAddressResult {
  province_id: string | null;
  regency_id: string | null;
  district_id: string | null;
  village_id: string | null;
  street_address: string | null;
  house_number: string | null;
  rt: string | null;
  rw: string | null;
  postal_code: string | null;
  alamat: string;
}

export class WilayahService {
  constructor(private readonly repository: WilayahRepository = new WilayahRepository()) {}

  listProvinces(q?: string): Promise<WilayahItem[]> {
    return this.repository.listProvinces(q);
  }

  listRegencies(provinceId: string, q?: string): Promise<WilayahItem[]> {
    if (!provinceId.trim()) {
      throw ApiError.validation('province_id wajib diisi');
    }
    return this.repository.listRegencies(provinceId.trim(), q);
  }

  listDistricts(regencyId: string, q?: string): Promise<WilayahItem[]> {
    if (!regencyId.trim()) {
      throw ApiError.validation('regency_id wajib diisi');
    }
    return this.repository.listDistricts(regencyId.trim(), q);
  }

  listVillages(districtId: string, q?: string): Promise<WilayahItem[]> {
    if (!districtId.trim()) {
      throw ApiError.validation('district_id wajib diisi');
    }
    return this.repository.listVillages(districtId.trim(), q);
  }

  /**
   * Memvalidasi hierarki wilayah + anti-duplikasi input manual, lalu menghasilkan
   * alamat terstruktur dan string alamat lengkap siap simpan.
   */
  async resolveAndValidateAddress(
    input: StructuredAddressPayload,
    options: { requireStructured?: boolean; allowLegacyOnly?: boolean } = {}
  ): Promise<ResolvedAddressResult> {
    const pid = input.province_id?.trim() || null;
    const rid = input.regency_id?.trim() || null;
    const did = input.district_id?.trim() || null;
    const vid = input.village_id?.trim() || null;
    const street = input.street_address?.trim() || null;
    const houseNo = input.house_number?.trim() || null;
    const rt = input.rt?.trim() || null;
    const rw = input.rw?.trim() || null;
    const postal = input.postal_code?.trim() || null;
    const legacy = input.alamat?.trim() || null;

    const hasAnyRegion = Boolean(pid || rid || did || vid);

    if (hasAnyRegion) {
      if (!pid || !rid || !did || !vid) {
        throw ApiError.validation('Validasi wilayah alamat gagal', [
          { path: ['village_id'], message: 'Provinsi, Kabupaten/Kota, Kecamatan, dan Kelurahan/Desa harus dipilih lengkap.' }
        ]);
      }

      const hierarchy: WilayahHierarchyNames | null = await this.repository.resolveHierarchy(pid, rid, did, vid);
      if (!hierarchy) {
        throw ApiError.validation('Validasi wilayah alamat gagal', [
          { path: ['village_id'], message: 'Kombinasi Provinsi, Kabupaten/Kota, Kecamatan, dan Kelurahan/Desa tidak valid.' }
        ]);
      }

      if (!street) {
        throw ApiError.validation('Validasi detail alamat gagal', [
          { path: ['street_address'], message: 'Nama Jalan / Gang wajib diisi.' }
        ]);
      }

      const dupCheck = validateNoRegionDuplication(street, houseNo, {
        provinceName: hierarchy.province_name,
        regencyName: hierarchy.regency_name,
        districtName: hierarchy.district_name,
        villageName: hierarchy.village_name
      });

      if (!dupCheck.valid) {
        throw ApiError.validation(dupCheck.warnings[0] ?? 'Input alamat mengandung pengulangan nama wilayah.', [
          { path: ['street_address'], message: dupCheck.warnings.join(' ') }
        ]);
      }

      const formatted = formatStructuredAddress({
        province_id: pid,
        regency_id: rid,
        district_id: did,
        village_id: vid,
        provinceName: hierarchy.province_name,
        regencyName: hierarchy.regency_name,
        districtName: hierarchy.district_name,
        villageName: hierarchy.village_name,
        street_address: street,
        house_number: houseNo,
        rt,
        rw,
        postal_code: postal
      });

      return {
        province_id: pid,
        regency_id: rid,
        district_id: did,
        village_id: vid,
        street_address: street,
        house_number: houseNo,
        rt,
        rw,
        postal_code: postal,
        alamat: formatted
      };
    }

    if (options.requireStructured && !options.allowLegacyOnly) {
      throw ApiError.validation('Wilayah alamat Indonesia wajib dipilih (Provinsi hingga Kelurahan/Desa).');
    }

    if (!legacy && options.requireStructured) {
      throw ApiError.validation('Alamat lengkap wajib diisi.');
    }

    return {
      province_id: null,
      regency_id: null,
      district_id: null,
      village_id: null,
      street_address: street,
      house_number: houseNo,
      rt,
      rw,
      postal_code: postal,
      alamat: legacy ?? ''
    };
  }
}

export default WilayahService;
