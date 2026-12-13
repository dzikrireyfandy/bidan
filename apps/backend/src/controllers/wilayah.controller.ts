import { asyncHandler } from '../middleware/asyncHandler';
import respond from '../http/respond';
import WilayahService from '../services/wilayah.service';

const service = new WilayahService();

export const listProvinsi = asyncHandler(async (req, res) => {
  const q = typeof req.body?.q === 'string' ? req.body.q : typeof req.query?.q === 'string' ? req.query.q : undefined;
  return respond.ok(res, await service.listProvinces(q));
});

export const listKabupaten = asyncHandler(async (req, res) => {
  const provinceId = String(req.body?.province_id ?? req.query?.province_id ?? '');
  const q = typeof req.body?.q === 'string' ? req.body.q : typeof req.query?.q === 'string' ? req.query.q : undefined;
  return respond.ok(res, await service.listRegencies(provinceId, q));
});

export const listKecamatan = asyncHandler(async (req, res) => {
  const regencyId = String(req.body?.regency_id ?? req.query?.regency_id ?? '');
  const q = typeof req.body?.q === 'string' ? req.body.q : typeof req.query?.q === 'string' ? req.query.q : undefined;
  return respond.ok(res, await service.listDistricts(regencyId, q));
});

export const listKelurahan = asyncHandler(async (req, res) => {
  const districtId = String(req.body?.district_id ?? req.query?.district_id ?? '');
  const q = typeof req.body?.q === 'string' ? req.body.q : typeof req.query?.q === 'string' ? req.query.q : undefined;
  return respond.ok(res, await service.listVillages(districtId, q));
});

export default {
  listProvinsi,
  listKabupaten,
  listKecamatan,
  listKelurahan
};
