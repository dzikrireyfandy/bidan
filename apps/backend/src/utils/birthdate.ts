export const MAX_PATIENT_AGE_YEARS = 130;

/**
 * Mengembalikan tanggal hari ini di zona waktu WIB (Asia/Jakarta) dalam format YYYY-MM-DD.
 */
export function getTodayIsoWib(referenceDate: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(referenceDate);
}

/**
 * Memeriksa apakah string YYYY-MM-DD merupakan tanggal kalender yang valid (mis. menolak 2024-02-30).
 */
export function isValidCalendarDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Menghitung usia akurat berdasarkan tahun, bulan, dan tanggal kalender.
 */
export function calculateAgeYears(dobIso: string, todayIso: string = getTodayIsoWib()): number {
  const [dy, dm, dd] = dobIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  let age = (ty ?? 0) - (dy ?? 0);
  if ((tm ?? 0) < (dm ?? 0) || ((tm ?? 0) === (dm ?? 0) && (td ?? 0) < (dd ?? 0))) {
    age -= 1;
  }
  return age;
}

export interface BirthdateValidationResult {
  valid: boolean;
  ageYears?: number;
  message?: string;
}

/**
 * Validasi tanggal lahir:
 * - Format kalender valid (YYYY-MM-DD)
 * - Tidak boleh melebihi tanggal hari ini (WIB)
 * - Usia maksimal 130 tahun (memperhitungkan tanggal, bulan, dan tahun secara akurat)
 */
export function validateBirthdate(
  dobIso: string | undefined | null,
  referenceDate: Date = new Date(),
  maxAgeYears: number = MAX_PATIENT_AGE_YEARS
): BirthdateValidationResult {
  const clean = (dobIso ?? '').trim();
  if (!clean) {
    return { valid: false, message: 'Tanggal lahir wajib diisi.' };
  }
  if (!isValidCalendarDate(clean)) {
    return { valid: false, message: 'Format atau tanggal lahir tidak valid.' };
  }

  const todayIso = getTodayIsoWib(referenceDate);
  if (clean > todayIso) {
    return { valid: false, message: 'Tanggal lahir tidak boleh melebihi tanggal hari ini.' };
  }

  const [ty = 2026, tm = 1, td = 1] = todayIso.split('-').map(Number);
  const minYear = ty - maxAgeYears;
  const minCheckDt = new Date(Date.UTC(minYear, tm - 1, td));
  const minDateIso =
    minCheckDt.getUTCMonth() !== tm - 1
      ? `${String(minYear).padStart(4, '0')}-02-28`
      : `${String(minYear).padStart(4, '0')}-${String(tm).padStart(2, '0')}-${String(td).padStart(2, '0')}`;

  const age = calculateAgeYears(clean, todayIso);
  if (clean < minDateIso || age > maxAgeYears) {
    return {
      valid: false,
      ageYears: age,
      message: `Usia maksimal yang diperbolehkan adalah ${maxAgeYears} tahun (tanggal lahir terlalu lampau).`
    };
  }

  return { valid: true, ageYears: age };
}
