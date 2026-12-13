import { Router } from 'express';
import { z } from 'zod';
import { validate } from './_validate';
import { defineRoute } from './_registry';
import {
  listKabupaten,
  listKecamatan,
  listKelurahan,
  listProvinsi
} from '../../controllers/wilayah.controller';

const router = Router();

const searchOnlySchema = z.object({
  q: z.string().trim().max(100).optional()
});

const regencyQuerySchema = z.object({
  province_id: z.string().trim().min(1, 'province_id wajib diisi').max(10),
  q: z.string().trim().max(100).optional()
});

const districtQuerySchema = z.object({
  regency_id: z.string().trim().min(1, 'regency_id wajib diisi').max(10),
  q: z.string().trim().max(100).optional()
});

const villageQuerySchema = z.object({
  district_id: z.string().trim().min(1, 'district_id wajib diisi').max(10),
  q: z.string().trim().max(100).optional()
});

defineRoute(
  router,
  { method: 'post', path: '/wilayah/provinsi/list', auth: false, profiles: [], schemas: { body: searchOnlySchema } },
  validate({ body: searchOnlySchema }),
  listProvinsi
);

defineRoute(
  router,
  { method: 'post', path: '/wilayah/kabupaten/list', auth: false, profiles: [], schemas: { body: regencyQuerySchema } },
  validate({ body: regencyQuerySchema }),
  listKabupaten
);

defineRoute(
  router,
  { method: 'post', path: '/wilayah/kecamatan/list', auth: false, profiles: [], schemas: { body: districtQuerySchema } },
  validate({ body: districtQuerySchema }),
  listKecamatan
);

defineRoute(
  router,
  { method: 'post', path: '/wilayah/kelurahan/list', auth: false, profiles: [], schemas: { body: villageQuerySchema } },
  validate({ body: villageQuerySchema }),
  listKelurahan
);

export default router;
