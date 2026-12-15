export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const PHONE_REGEX = /^08\d{8,11}$/;
export const MAX_PATIENT_AGE_YEARS = 130;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function sanitizePhoneInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 13);
}

export function sanitizeNikInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 16);
}

export function validateNik(value: string, required = true): string | null {
  const raw = value.trim();
  if (!raw) return required ? 'NIK wajib diisi (16 digit angka).' : null;
  if (!/^\d{16}$/.test(raw)) return 'NIK harus terdiri dari tepat 16 digit angka.';
  return null;
}

export function validateEmail(value: string, required = true): string | null {
  const raw = value.trim();
  if (!raw) return required ? 'Alamat email wajib diisi.' : null;
  if (/\s/.test(raw)) return 'Alamat email tidak boleh mengandung spasi.';
  if (!EMAIL_REGEX.test(raw)) return 'Format email tidak valid (contoh: pasien@domain.id).';
  return null;
}

export function validatePhone(value: string, required = true): string | null {
  const raw = value.trim();
  if (!raw) return required ? 'Nomor telepon wajib diisi.' : null;
  if (!/^\d+$/.test(raw)) return 'Nomor telepon hanya boleh berisi angka 0 sampai 9.';
  if (!raw.startsWith('08')) return 'Nomor telepon harus diawali dengan 08.';
  if (raw.length < 10 || raw.length > 13) return 'Nomor telepon harus 10 hingga 13 digit.';
  return null;
}

export function getTodayIsoWib(referenceDate: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(referenceDate);
}

export function getMinBirthDateIsoWib(referenceDate: Date = new Date()): string {
  const today = getTodayIsoWib(referenceDate);
  const [y, m, d] = today.split('-').map(Number);
  const minYear = (y ?? 2026) - MAX_PATIENT_AGE_YEARS;
  const dt = new Date(Date.UTC(minYear, (m ?? 1) - 1, d ?? 1));
  if (dt.getUTCMonth() !== (m ?? 1) - 1) {
    return `${minYear}-02-28`;
  }
  return `${String(minYear).padStart(4, '0')}-${String(m ?? 1).padStart(2, '0')}-${String(d ?? 1).padStart(2, '0')}`;
}

export function calculateAgeYears(dobIso: string, todayIso: string = getTodayIsoWib()): number {
  const [dy, dm, dd] = dobIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  let age = (ty ?? 0) - (dy ?? 0);
  if ((tm ?? 0) < (dm ?? 0) || ((tm ?? 0) === (dm ?? 0) && (td ?? 0) < (dd ?? 0))) {
    age -= 1;
  }
  return age;
}

export function validateBirthdate(
  value: string,
  required = true,
  referenceDate: Date = new Date()
): string | null {
  const raw = value.trim();
  if (!raw) return required ? 'Tanggal lahir wajib diisi.' : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return 'Format tanggal lahir harus YYYY-MM-DD.';
  const [y, m, d] = raw.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== (m ?? 1) - 1 || dt.getUTCDate() !== d) {
    return 'Tanggal lahir tidak valid pada kalender.';
  }
  const todayIso = getTodayIsoWib(referenceDate);
  if (raw > todayIso) {
    return 'Tanggal lahir tidak boleh melebihi tanggal hari ini.';
  }
  const age = calculateAgeYears(raw, todayIso);
  if (age > MAX_PATIENT_AGE_YEARS) {
    return `Usia maksimal yang diperbolehkan adalah ${MAX_PATIENT_AGE_YEARS} tahun.`;
  }
  return null;
}

const normalizeWs = (val: string): string => val.trim().replace(/\s+/g, ' ');
const stripRegionPrefix = (name: string): string =>
  normalizeWs(name)
    .replace(/^(provinsi|prov\.?|kabupaten|kab\.?|kota|kecamatan|kec\.?|kelurahan|kel\.?|desa|ds\.?)\s+/i, '')
    .trim();
const escapeRegex = (val: string): string => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function validateNoRegionDuplicationClient(
  streetAddress: string,
  houseNumber: string,
  regions: {
    provinceName?: string;
    regencyName?: string;
    districtName?: string;
    villageName?: string;
  }
): string[] {
  const warnings: string[] = [];
  const combined = [streetAddress, houseNumber].map(normalizeWs).filter(Boolean).join(', ');
  if (!combined) return warnings;

  if (/\b(?:rt|rw)\s*\.?\s*\d{1,3}\b/i.test(combined)) {
    warnings.push('Jangan masukkan RT/RW di kolom Nama Jalan. Gunakan kolom RT dan RW yang tersedia.');
  }
  if (/\bkode\s*pos\b/i.test(combined)) {
    warnings.push('Jangan masukkan Kode Pos di kolom Nama Jalan. Gunakan kolom Kode Pos yang tersedia.');
  }

  const checks = [
    { label: 'Kelurahan/Desa', fullName: regions.villageName, prefix: /\b(?:kelurahan|kel\.?|desa|ds\.?)\s+/i },
    { label: 'Kecamatan', fullName: regions.districtName, prefix: /\b(?:kecamatan|kec\.?)\s+/i },
    { label: 'Kabupaten/Kota', fullName: regions.regencyName, prefix: /\b(?:kabupaten|kab\.?|kota)\s+/i },
    { label: 'Provinsi', fullName: regions.provinceName, prefix: /\b(?:provinsi|prov\.?)\s+/i }
  ];
  const segments = combined.split(/[,;/]+/).map((s) => normalizeWs(s).toLowerCase()).filter(Boolean);

  for (const item of checks) {
    const rawName = normalizeWs(item.fullName ?? '');
    if (!rawName) continue;
    const core = stripRegionPrefix(rawName);
    if (!core || core.length < 2) continue;

    const explicit = new RegExp(`(?:${item.prefix.source})${escapeRegex(core)}\\b`, 'i');
    const fullPat =
      rawName.toLowerCase() !== core.toLowerCase()
        ? new RegExp(`\\b${escapeRegex(rawName)}\\b`, 'i')
        : null;
    const standalone = segments.some((seg) => seg === core.toLowerCase() || seg === rawName.toLowerCase());

    if (explicit.test(combined) || (fullPat && fullPat.test(combined)) || standalone) {
      warnings.push(
        `Nama ${item.label} "${rawName}" tidak perlu diulang di input manual karena sudah dipilih pada dropdown wilayah.`
      );
    }
  }

  return warnings;
}

export function formatStructuredAddressClient(input: {
  street_address?: string;
  house_number?: string;
  rt?: string;
  rw?: string;
  postal_code?: string;
  villageName?: string;
  districtName?: string;
  regencyName?: string;
  provinceName?: string;
}): string {
  const street = normalizeWs(input.street_address ?? '');
  const houseNo = normalizeWs(input.house_number ?? '').replace(/^no\.?\s*/i, '');
  const pad = (v?: string) => {
    const d = (v ?? '').trim().replace(/\D/g, '');
    return d ? (d.length === 1 ? d.padStart(2, '0') : d) : '';
  };
  const rt = pad(input.rt);
  const rw = pad(input.rw);
  const postal = normalizeWs(input.postal_code ?? '');

  const parts: string[] = [];
  if (street) parts.push(houseNo ? `${street} No. ${houseNo}` : street);
  else if (houseNo) parts.push(`No. ${houseNo}`);

  if (rt && rw) parts.push(`RT ${rt}/RW ${rw}`);
  else if (rt) parts.push(`RT ${rt}`);
  else if (rw) parts.push(`RW ${rw}`);

  const fmtPref = (pref: string, name?: string) => {
    const c = normalizeWs(name ?? '');
    if (!c) return '';
    if (new RegExp(`^${escapeRegex(pref)}\\b`, 'i').test(c)) return c;
    if (pref === 'Kelurahan' && /^(kel\.?|desa|ds\.?)\b/i.test(c)) return c;
    if (pref === 'Kecamatan' && /^kec\.?\b/i.test(c)) return c;
    return `${pref} ${c}`;
  };

  const v = fmtPref('Kelurahan', input.villageName);
  const d = fmtPref('Kecamatan', input.districtName);
  const r = normalizeWs(input.regencyName ?? '');
  const p = normalizeWs(input.provinceName ?? '');

  if (v) parts.push(v);
  if (d) parts.push(d);
  if (r) parts.push(r);
  if (p) parts.push(p);
  if (postal) parts.push(postal);

  return parts.join(', ');
}

export function formatRupiah(amount: unknown): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(num);
}

export function formatTanggalId(iso: unknown): string {
  if (!iso || typeof iso !== 'string') return '-';
  const clean = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return String(iso);
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(dt);
}

export function getStaffInitials(fullName: string): string {
  const cleaned = (fullName || '')
    .replace(/^(drg?\.|ns\.|apt\.|prof\.|ir\.|h\.|hj\.)\s+/gi, '')
    .split(',')[0]
    ?.trim();
  const tokens = (cleaned || fullName || 'RS')
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (tokens.length === 0) return 'RS';
  if (tokens.length === 1) return (tokens[0] ?? 'RS').slice(0, 2).toUpperCase();
  return `${tokens[0]?.[0] ?? 'R'}${tokens[1]?.[0] ?? 'S'}`.toUpperCase();
}
