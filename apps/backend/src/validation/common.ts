import { z } from 'zod';
import ApiError from '../errors/ApiError';
import { validateBirthdate } from '../utils/birthdate';

export const emptyBodySchema = z.object({});

export const GUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
export const uuidSchema = z.string().trim().regex(GUID_REGEX, 'Format ID tidak valid');
export const idParams = z.object({ id: uuidSchema });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  search: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  sort_by: z.string().trim().max(50).optional(),
  sort_dir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional()
});

export const limitSchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional()
});

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD');

export const birthDateSchema = dateSchema.superRefine((val, ctx) => {
  const res = validateBirthdate(val);
  if (!res.valid) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: res.message ?? 'Tanggal lahir tidak valid.'
    });
  }
});

export const structuredAddressFields = {
  province_id: z.string().trim().max(10).nullable().optional(),
  regency_id: z.string().trim().max(10).nullable().optional(),
  district_id: z.string().trim().max(10).nullable().optional(),
  village_id: z.string().trim().max(15).nullable().optional(),
  street_address: z.string().trim().max(200).nullable().optional(),
  house_number: z.string().trim().max(30).nullable().optional(),
  rt: z.string().trim().regex(/^(\d{1,3})?$/, 'RT hanya boleh berisi angka 1-3 digit').nullable().optional(),
  rw: z.string().trim().regex(/^(\d{1,3})?$/, 'RW hanya boleh berisi angka 1-3 digit').nullable().optional(),
  postal_code: z.string().trim().regex(/^(\d{5})?$/, 'Kode pos harus 5 digit angka').nullable().optional()
};

export const todayIsoWib = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

export const dateTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/, 'Format tanggal/waktu tidak valid');

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^08\d{8,11}$/, 'Nomor telepon harus diawali 08, hanya berisi angka 0-9, dan panjang 10-13 digit');

export const nikSchema = z.string().trim().regex(/^\d{16}$/, 'NIK harus 16 digit angka');

export const emailStringSchema = z
  .string()
  .trim()
  .min(5, 'Format email tidak valid')
  .max(254, 'Email maksimal 254 karakter')
  .refine((val) => !/\s/.test(val), 'Email tidak boleh mengandung spasi')
  .pipe(z.string().email('Format email tidak valid'))
  .transform((val) => val.toLowerCase());

export const optionalEmailSchema = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  emailStringSchema.optional()
);

export const parseInput = <S extends z.ZodType>(schema: S, value: unknown, label: string): z.infer<S> => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw ApiError.validation(`Validasi ${label} gagal`, result.error.issues);
  }
  return result.data;
};

export const parseBody = <S extends z.ZodType>(schema: S, body: unknown): z.infer<S> =>
  parseInput(schema, body, 'body');

export const parseQuery = <S extends z.ZodType>(schema: S, query: unknown): z.infer<S> =>
  parseInput(schema, query, 'query');

export const parseParams = <S extends z.ZodType>(schema: S, params: unknown): z.infer<S> =>
  parseInput(schema, params, 'params');

export const paginate = (value: unknown, fallback: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.trunc(parsed), max);
};

export const hitungPanjangHariInklusif = (dariIso: string, sampaiIso: string): number => {
  const [dy = 0, dm = 1, dd = 1] = dariIso.split('-').map(Number);
  const [sy = 0, sm = 1, sd = 1] = sampaiIso.split('-').map(Number);
  const dariUtc = Date.UTC(dy, dm - 1, dd);
  const sampaiUtc = Date.UTC(sy, sm - 1, sd);
  return Math.round((sampaiUtc - dariUtc) / 86_400_000) + 1;
};

export const periodRange = (value: { dari?: string | null; sampai?: string | null }): void => {
  if (value.dari && value.sampai && value.dari > value.sampai) {
    throw ApiError.validation('Validasi periode gagal', [
      { path: ['dari'], message: 'Tanggal awal tidak boleh lebih besar dari tanggal akhir' }
    ]);
  }
  if (value.dari && value.sampai) {
    const inclusiveDays = hitungPanjangHariInklusif(value.dari, value.sampai);
    if (inclusiveDays > 366) {
      throw ApiError.validation('Validasi periode gagal', [
        { path: ['sampai'], message: 'Rentang periode maksimal 366 hari' }
      ]);
    }
  }
};

export default {
  emptyBodySchema,
  uuidSchema,
  idParams,
  paginationSchema,
  limitSchema,
  dateSchema,
  dateTimeSchema,
  phoneSchema,
  nikSchema,
  optionalEmailSchema,
  parseInput,
  parseBody,
  parseQuery,
  parseParams,
  paginate,
  periodRange
};
