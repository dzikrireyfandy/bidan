import db from '../db/pool';
import { ensureWilayahSeeded } from '../db/wilayahSeeder';

export interface WilayahItem {
  id: string;
  nama: string;
}

export interface WilayahHierarchyNames {
  province_id: string;
  province_name: string;
  regency_id: string;
  regency_name: string;
  district_id: string;
  district_name: string;
  village_id: string;
  village_name: string;
}

export class WilayahRepository {
  async listProvinces(q?: string): Promise<WilayahItem[]> {
    await ensureWilayahSeeded();
    const term = q?.trim() ? `%${q.trim()}%` : null;
    const res = await db.query<WilayahItem>(
      `SELECT province_id AS id, nama
         FROM dbo.[Wilayah_Provinsi]
        WHERE @term IS NULL OR nama LIKE @term
        ORDER BY nama ASC`,
      { term }
    );
    return res.recordset;
  }

  async listRegencies(provinceId: string, q?: string): Promise<WilayahItem[]> {
    await ensureWilayahSeeded();
    const term = q?.trim() ? `%${q.trim()}%` : null;
    const res = await db.query<WilayahItem>(
      `SELECT regency_id AS id, nama
         FROM dbo.[Wilayah_Kabupaten]
        WHERE province_id = @provinceId
          AND (@term IS NULL OR nama LIKE @term)
        ORDER BY nama ASC`,
      { provinceId, term }
    );
    return res.recordset;
  }

  async listDistricts(regencyId: string, q?: string): Promise<WilayahItem[]> {
    await ensureWilayahSeeded();
    const term = q?.trim() ? `%${q.trim()}%` : null;
    const res = await db.query<WilayahItem>(
      `SELECT district_id AS id, nama
         FROM dbo.[Wilayah_Kecamatan]
        WHERE regency_id = @regencyId
          AND (@term IS NULL OR nama LIKE @term)
        ORDER BY nama ASC`,
      { regencyId, term }
    );
    return res.recordset;
  }

  async listVillages(districtId: string, q?: string): Promise<WilayahItem[]> {
    await ensureWilayahSeeded();
    const term = q?.trim() ? `%${q.trim()}%` : null;
    const res = await db.query<WilayahItem>(
      `SELECT village_id AS id, nama
         FROM dbo.[Wilayah_Kelurahan]
        WHERE district_id = @districtId
          AND (@term IS NULL OR nama LIKE @term)
        ORDER BY nama ASC`,
      { districtId, term }
    );
    return res.recordset;
  }

  async resolveHierarchy(
    provinceId: string,
    regencyId: string,
    districtId: string,
    villageId: string
  ): Promise<WilayahHierarchyNames | null> {
    await ensureWilayahSeeded();
    const res = await db.query<WilayahHierarchyNames>(
      `SELECT p.province_id, p.nama AS province_name,
              r.regency_id, r.nama AS regency_name,
              d.district_id, d.nama AS district_name,
              v.village_id, v.nama AS village_name
         FROM dbo.[Wilayah_Kelurahan] v
         JOIN dbo.[Wilayah_Kecamatan] d ON d.district_id = v.district_id
         JOIN dbo.[Wilayah_Kabupaten] r ON r.regency_id = d.regency_id
         JOIN dbo.[Wilayah_Provinsi] p ON p.province_id = r.province_id
        WHERE v.village_id = @villageId
          AND d.district_id = @districtId
          AND r.regency_id = @regencyId
          AND p.province_id = @provinceId`,
      { provinceId, regencyId, districtId, villageId }
    );
    return res.recordset[0] ?? null;
  }
}

export default WilayahRepository;
