import { asyncHandler } from '../middleware/asyncHandler';
import respond from '../http/respond';
import { PasienService } from '../services/pasien.service';
import type {
  AlergiBody,
  AlergiUpdateBody,
  KonfirmasiRedFlagBody,
  PasienSearchInput,
  UpdatePasienBody,
  WalkInBody
} from '../validation/pasien';

const service = new PasienService();

export const listIdentitas = asyncHandler(async (req, res) => {
  const body = req.validated?.body as PasienSearchInput;
  const result = await service.listIdentitasPaged(body);
  return respond.ok(res, result.rows, result.meta);
});

export const walkIn = asyncHandler(async (req, res) => {
  const body = req.validated?.body as WalkInBody;
  return respond.created(res, await service.walkIn(body));
});

export const updatePasien = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params as { id: string };
  const body = req.validated?.body as UpdatePasienBody;
  return respond.ok(res, await service.updatePasien(id, body));
});

export const listPasien = asyncHandler(async (req, res) => {
  const body = req.validated?.body as PasienSearchInput;
  const result = await service.listPaged(body);
  return respond.ok(res, result.rows, result.meta);
});

export const rmeDetail = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params as { id: string };
  return respond.ok(res, await service.rmeDetail(id));
});

export const addAlergi = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params as { id: string };
  const body = req.validated?.body as AlergiBody;
  return respond.created(res, await service.addAlergi(id, body, req.auth?.stafId ?? null));
});

export const updateAlergi = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params as { id: string };
  const body = req.validated?.body as AlergiUpdateBody;
  return respond.ok(res, await service.updateAlergi(id, body));
});

export const konfirmasiRedFlag = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params as { id: string };
  const body = req.validated?.body as KonfirmasiRedFlagBody;
  return respond.ok(res, await service.konfirmasiRedFlag(id, body, req.auth));
});

export const exportRme = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params as { id: string };
  return respond.ok(res, await service.exportRme(id));
});

export const portalRingkasan = asyncHandler(async (req, res) => {
  return respond.ok(res, await service.portalRingkasan(req.auth));
});

export default {
  listIdentitas,
  walkIn,
  updatePasien,
  listPasien,
  rmeDetail,
  addAlergi,
  updateAlergi,
  konfirmasiRedFlag,
  exportRme,
  portalRingkasan
};
