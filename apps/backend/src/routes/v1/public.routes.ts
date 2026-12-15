import { Router } from 'express';
import { validate } from './_validate';
import { defineRoute } from './_registry';
import { emptyBodySchema } from '../../validation/common';
import {
  antreanListSchema,
  cekPasienSchema,
  jadwalListSchema,
  kontenListSchema,
  layananListSchema,
  reservasiSchema
} from '../../validation/public';
import {
  cekPasien,
  createReservasi,
  direktoriRumahSakit,
  listAntreanPublik,
  listJadwal,
  listKonten,
  listLayanan
} from '../../controllers/public.controller';

const router = Router();

defineRoute(
  router,
  { method: 'post', path: '/public/konten/list', auth: false, profiles: [], schemas: { body: kontenListSchema } },
  validate({ body: kontenListSchema }),
  listKonten
);

defineRoute(
  router,
  { method: 'post', path: '/public/layanan/list', auth: false, profiles: [], schemas: { body: layananListSchema } },
  validate({ body: layananListSchema }),
  listLayanan
);

defineRoute(
  router,
  { method: 'post', path: '/public/jadwal/list', auth: false, profiles: [], schemas: { body: jadwalListSchema } },
  validate({ body: jadwalListSchema }),
  listJadwal
);

defineRoute(
  router,
  { method: 'post', path: '/public/sesi/list', auth: false, profiles: [], schemas: { body: jadwalListSchema } },
  validate({ body: jadwalListSchema }),
  listJadwal
);

defineRoute(
  router,
  { method: 'post', path: '/public/pasien/cek', auth: false, profiles: [], schemas: { body: cekPasienSchema } },
  validate({ body: cekPasienSchema }),
  cekPasien
);

defineRoute(
  router,
  { method: 'post', path: '/public/antrean/list', auth: false, profiles: [], schemas: { body: antreanListSchema } },
  validate({ body: antreanListSchema }),
  listAntreanPublik
);

defineRoute(
  router,
  { method: 'post', path: '/public/reservasi', auth: false, profiles: [], schemas: { body: reservasiSchema } },
  validate({ body: reservasiSchema }),
  createReservasi
);

defineRoute(
  router,
  { method: 'post', path: '/public/rs/direktori', auth: false, profiles: [], schemas: { body: emptyBodySchema } },
  validate({ body: emptyBodySchema }),
  direktoriRumahSakit
);

export default router;
