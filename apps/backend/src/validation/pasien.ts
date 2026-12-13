import { z } from 'zod';
import {
  birthDateSchema,
  nikSchema,
  optionalEmailSchema,
  phoneSchema,
  structuredAddressFields,
  uuidSchema
} from './common';

export const pasienSearchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  sort_by: z.enum(['nama', 'no_rm', 'tgl_lahir', 'created_at']).optional(),
  sort_dir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional()
});

export const walkInSchema = z
  .object({
    pasien_id: uuidSchema.optional(),
    nik: nikSchema,
    nama: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100),
    jenis_kelamin: z.string().trim().min(1, 'Jenis kelamin wajib dipilih').max(20),
    tgl_lahir: birthDateSchema,
    tempat_lahir: z.string().trim().min(1).max(100).optional().default('-'),
    alamat: z.string().trim().max(500).optional().default(''),
    ...structuredAddressFields,
    no_telepon: phoneSchema,
    gol_darah: z.string().trim().min(1).max(20).optional().default('O'),
    status_pernikahan: z.string().trim().min(1).max(20).optional().default('MENIKAH'),
    pekerjaan: z.string().trim().max(100).optional().default('Lainnya'),
    email: optionalEmailSchema,
    jenis_pembayaran: z.enum(['MANDIRI', 'BPJS', 'ASURANSI']).optional(),
    unit_id: uuidSchema.optional(),
    dpjp_staf_id: uuidSchema.optional(),
    penjamin_id: uuidSchema.optional(),
    layanan_id: uuidSchema.optional(),
    jadwal_id: uuidSchema.optional(),
    jenis_kunjungan: z.string().max(30).default('RAWAT_JALAN'),
    tanpa_kunjungan: z.boolean().optional()
  })
  .refine((val) => val.tanpa_kunjungan === true || Boolean(val.unit_id), {
    path: ['unit_id'],
    message: 'unit_id wajib diisi untuk pendaftaran kunjungan walk-in'
  })
  .refine(
    (val) =>
      Boolean(val.alamat?.trim()) ||
      (Boolean(val.province_id) && Boolean(val.regency_id) && Boolean(val.district_id) && Boolean(val.village_id)),
    {
      path: ['alamat'],
      message: 'Alamat wajib diisi atau pilih wilayah Indonesia lengkap.'
    }
  );

export const updatePasienSchema = z
  .object({
    nik: nikSchema.optional(),
    nama: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(100).optional(),
    jenis_kelamin: z.string().trim().min(1).max(20).optional(),
    tgl_lahir: birthDateSchema.optional(),
    tempat_lahir: z.string().trim().max(100).nullable().optional(),
    alamat: z.string().trim().max(500).optional(),
    ...structuredAddressFields,
    no_telepon: phoneSchema.optional(),
    gol_darah: z.string().trim().max(20).nullable().optional(),
    status_pernikahan: z.string().trim().max(20).nullable().optional(),
    pekerjaan: z.string().trim().max(100).nullable().optional(),
    email: optionalEmailSchema,
    jenis_pembayaran: z.enum(['MANDIRI', 'BPJS', 'ASURANSI']).optional()
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'Minimal satu field harus diisi untuk pembaruan data pasien.'
  });

export const alergiSchema = z.object({
  obat_id: uuidSchema.optional(),
  kategori: z.string().min(1).max(30),
  nama: z.string().min(1).max(100),
  keterangan: z.string().max(255).optional()
});

export const alergiUpdateSchema = z.object({
  kategori: z.string().min(1).max(30).optional(),
  nama: z.string().min(1).max(100).optional(),
  keterangan: z.string().max(255).optional(),
  aktif: z.boolean().optional()
});

export const konfirmasiRedFlagSchema = z.object({
  kunjungan_id: uuidSchema.optional(),
  catatan: z.string().max(500).optional()
});

export type PasienSearchInput = z.infer<typeof pasienSearchSchema>;
export type WalkInBody = z.infer<typeof walkInSchema>;
export type UpdatePasienBody = z.infer<typeof updatePasienSchema>;
export type AlergiBody = z.infer<typeof alergiSchema>;
export type AlergiUpdateBody = z.infer<typeof alergiUpdateSchema>;
export type KonfirmasiRedFlagBody = z.infer<typeof konfirmasiRedFlagSchema>;
