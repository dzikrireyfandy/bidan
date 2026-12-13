import { RequestHandler } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import respond from '../http/respond';
import type { MasterService } from '../services/master.service';

export interface MasterHandlers {
  list: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
}

/**
 * Handler tipis untuk seluruh endpoint master generik.
 * Tidak ada akses route/DB di sini; service yang menyimpan aturan bisnis.
 */
export const createMasterHandlers = (service: MasterService): MasterHandlers => ({
  list: asyncHandler(async (req, res) => {
    const body = (req.validated?.body ?? {}) as {
      page?: number;
      limit?: number;
      offset?: number;
      q?: string;
      search?: string;
    };
    const result = await service.listPaged(body);
    return respond.ok(res, result.rows, result.meta);
  }),
  create: asyncHandler(async (req, res) => {
    const row = await service.create((req.validated?.body ?? {}) as Record<string, unknown>, req.auth);
    return respond.created(res, row);
  }),
  update: asyncHandler(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const row = await service.update(id, (req.validated?.body ?? {}) as Record<string, unknown>, req.auth);
    return respond.ok(res, row);
  }),
  remove: asyncHandler(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    return respond.ok(res, await service.remove(id, req.auth));
  })
});

export default createMasterHandlers;
