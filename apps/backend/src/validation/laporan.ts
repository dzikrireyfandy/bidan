import { z } from 'zod';
import { dateSchema } from './common';

export const TIPE_KONTEN_VALUES = ['PROFIL', 'LAYANAN', 'KONTAK', 'GALERI', 'TESTIMONI', 'EDUKASI'] as const;

export const isValidTestimoniInitials = (val: string): boolean => {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 10) return false;
  // Hanya huruf, titik, dan spasi (maks 10 karakter)
  if (!/^[A-Za-z.\s]{1,10}$/.test(trimmed)) return false;
  // Tolak nama lengkap seperti "Budi S" atau "Siti" tanpa inisial/titik bila > 3 huruf tanpa titik
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.some((t) => !t.includes('.') && t.length > 3)) return false;
  return true;
};

export const periodeSchema = z.object({
  jenis_periode: z.enum(['HARIAN', 'BULANAN']).optional(),
  dari: dateSchema.optional(),
  sampai: dateSchema.optional(),
  pembanding_dari: dateSchema.optional(),
  pembanding_sampai: dateSchema.optional(),
  format: z.enum(['PDF', 'EXCEL', 'JSON']).optional(),
  limit: z.coerce.number().int().min(1).max(50000).optional()
});

export const kontenSchema = z
  .object({
    tipe: z.enum(TIPE_KONTEN_VALUES),
    judul: z.string().trim().min(1, 'Judul wajib diisi').max(150, 'Judul maksimal 150 karakter'),
    isi: z.string().trim().min(1, 'Isi konten wajib diisi'),
    media_url: z.string().max(255).default(''),
    urutan: z.coerce.number().int().min(0).default(0),
    terbit: z.boolean().default(true)
  })
  .superRefine((val, ctx) => {
    if (val.tipe === 'TESTIMONI' && !isValidTestimoniInitials(val.judul)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['judul'],
        message: 'Nama testimoni harus berupa inisial saja (maks 10 karakter, contoh: Ny. S. atau R.D.), bukan nama lengkap.'
      });
    }
  });

export const kontenUpdateSchema = z
  .object({
    tipe: z.enum(TIPE_KONTEN_VALUES).optional(),
    judul: z.string().trim().min(1, 'Judul wajib diisi').max(150, 'Judul maksimal 150 karakter').optional(),
    isi: z.string().trim().min(1, 'Isi konten wajib diisi').optional(),
    media_url: z.string().max(255).optional(),
    urutan: z.coerce.number().int().min(0).optional(),
    terbit: z.boolean().optional()
  })
  .superRefine((val, ctx) => {
    if (val.tipe === 'TESTIMONI' && val.judul !== undefined && !isValidTestimoniInitials(val.judul)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['judul'],
        message: 'Nama testimoni harus berupa inisial saja (maks 10 karakter, contoh: Ny. S. atau R.D.), bukan nama lengkap.'
      });
    }
  });

export type PeriodeInput = z.infer<typeof periodeSchema>;
export type KontenBody = z.infer<typeof kontenSchema>;
export type KontenUpdateBody = z.infer<typeof kontenUpdateSchema>;
