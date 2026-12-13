import sql from 'mssql';
import db from './pool';

interface ProvinceRow {
  code: string;
  name: string;
}

interface RegencyRow {
  code: string;
  province_code: string;
  name: string;
}

interface DistrictRow {
  code: string;
  regency_code: string;
  name: string;
}

interface VillageRow {
  code: string;
  district_code: string;
  name: string;
}

let seedPromise: Promise<void> | null = null;

/**
 * Mengisi tabel referensi Wilayah Indonesia secara idempoten (sekali jalan jika masih kosong)
 * menggunakan data resmi Kemendagri dari paket `idn-area-data`.
 */
export async function ensureWilayahSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const countRes = await db.query<{ cnt: number }>(
      `SELECT CASE WHEN OBJECT_ID('dbo.Wilayah_Provinsi', 'U') IS NULL THEN -1
                   ELSE (SELECT COUNT(*) FROM dbo.[Wilayah_Provinsi]) END AS cnt`
    );
    const cnt = Number(countRes.recordset[0]?.cnt ?? 0);
    if (cnt < 0 || cnt >= 38) {
      return;
    }

    const idnArea = await import('idn-area-data');
    const [provinces, regencies, districts, villages] = await Promise.all([
      idnArea.getProvinces() as Promise<ProvinceRow[]>,
      idnArea.getRegencies() as Promise<RegencyRow[]>,
      idnArea.getDistricts() as Promise<DistrictRow[]>,
      idnArea.getVillages() as Promise<VillageRow[]>
    ]);

    const pool = await db.connect();

    const bulkInsert = async (
      tableName: string,
      columns: Array<{ name: string; type: sql.ISqlType }>,
      rows: Array<string[]>
    ) => {
      const chunkSize = 5000;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const table = new sql.Table(tableName);
        table.create = false;
        for (const col of columns) {
          table.columns.add(col.name, col.type, { nullable: false });
        }
        const chunk = rows.slice(i, i + chunkSize);
        for (const row of chunk) {
          table.rows.add(...row);
        }
        await pool.request().bulk(table);
      }
    };

    const existingProv = await db.query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM dbo.[Wilayah_Provinsi]`);
    if (Number(existingProv.recordset[0]?.cnt ?? 0) === 0) {
      await bulkInsert(
        'dbo.Wilayah_Provinsi',
        [
          { name: 'province_id', type: sql.VarChar(10) },
          { name: 'nama', type: sql.NVarChar(100) }
        ],
        provinces.map((p) => [p.code, p.name])
      );
    }

    const existingReg = await db.query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM dbo.[Wilayah_Kabupaten]`);
    if (Number(existingReg.recordset[0]?.cnt ?? 0) === 0) {
      await bulkInsert(
        'dbo.Wilayah_Kabupaten',
        [
          { name: 'regency_id', type: sql.VarChar(10) },
          { name: 'province_id', type: sql.VarChar(10) },
          { name: 'nama', type: sql.NVarChar(120) }
        ],
        regencies.map((r) => [r.code, r.province_code, r.name])
      );
    }

    const existingDist = await db.query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM dbo.[Wilayah_Kecamatan]`);
    if (Number(existingDist.recordset[0]?.cnt ?? 0) === 0) {
      await bulkInsert(
        'dbo.Wilayah_Kecamatan',
        [
          { name: 'district_id', type: sql.VarChar(10) },
          { name: 'regency_id', type: sql.VarChar(10) },
          { name: 'nama', type: sql.NVarChar(120) }
        ],
        districts.map((d) => [d.code, d.regency_code, d.name])
      );
    }

    const existingVil = await db.query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM dbo.[Wilayah_Kelurahan]`);
    if (Number(existingVil.recordset[0]?.cnt ?? 0) === 0) {
      await bulkInsert(
        'dbo.Wilayah_Kelurahan',
        [
          { name: 'village_id', type: sql.VarChar(15) },
          { name: 'district_id', type: sql.VarChar(10) },
          { name: 'nama', type: sql.NVarChar(120) }
        ],
        villages.map((v) => [v.code, v.district_code, v.name])
      );
    }
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });

  return seedPromise;
}
