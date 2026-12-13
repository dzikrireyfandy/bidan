export interface WilayahNames {
  provinceName?: string | null;
  regencyName?: string | null;
  districtName?: string | null;
  villageName?: string | null;
}

export interface StructuredAddressInput extends WilayahNames {
  province_id?: string | null;
  regency_id?: string | null;
  district_id?: string | null;
  village_id?: string | null;
  street_address?: string | null;
  house_number?: string | null;
  rt?: string | null;
  rw?: string | null;
  postal_code?: string | null;
  legacy_alamat?: string | null;
}

const normalizeWhitespace = (val: string): string => val.trim().replace(/\s+/g, ' ');

const stripRegionPrefix = (name: string): string =>
  normalizeWhitespace(name)
    .replace(/^(provinsi|prov\.?|kabupaten|kab\.?|kota|kecamatan|kec\.?|kelurahan|kel\.?|desa|ds\.?)\s+/i, '')
    .trim();

const escapeRegex = (val: string): string => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatPrefixedRegion = (prefix: string, name?: string | null): string => {
  const clean = normalizeWhitespace(name ?? '');
  if (!clean) return '';
  if (new RegExp(`^${escapeRegex(prefix)}\\b`, 'i').test(clean)) {
    return clean;
  }
  if (prefix === 'Kelurahan' && /^(kel\.?|desa|ds\.?)\b/i.test(clean)) {
    return clean;
  }
  if (prefix === 'Kecamatan' && /^kec\.?\b/i.test(clean)) {
    return clean;
  }
  if (prefix === 'Kabupaten' && /^(kab\.?|kota)\b/i.test(clean)) {
    return clean;
  }
  return `${prefix} ${clean}`;
};

const padRtRw = (val?: string | null): string => {
  const digits = (val ?? '').trim().replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 1 ? digits.padStart(2, '0') : digits;
};

/**
 * Merangkai alamat lengkap dari komponen terstruktur tanpa pengulangan informasi wilayah.
 * Contoh: "Jalan Slamet Riyadi No. 15, RT 02/RW 03, Kelurahan Pabelan, Kecamatan Kartasura, Kabupaten Sukoharjo, Jawa Tengah"
 */
export function formatStructuredAddress(input: StructuredAddressInput): string {
  const street = normalizeWhitespace(input.street_address ?? '');
  const houseNo = normalizeWhitespace(input.house_number ?? '').replace(/^no\.?\s*/i, '');
  const rt = padRtRw(input.rt);
  const rw = padRtRw(input.rw);
  const postal = normalizeWhitespace(input.postal_code ?? '');

  const parts: string[] = [];

  if (street) {
    parts.push(houseNo ? `${street} No. ${houseNo}` : street);
  } else if (houseNo) {
    parts.push(`No. ${houseNo}`);
  }

  if (rt && rw) {
    parts.push(`RT ${rt}/RW ${rw}`);
  } else if (rt) {
    parts.push(`RT ${rt}`);
  } else if (rw) {
    parts.push(`RW ${rw}`);
  }

  const village = formatPrefixedRegion('Kelurahan', input.villageName);
  const district = formatPrefixedRegion('Kecamatan', input.districtName);
  const regency = normalizeWhitespace(input.regencyName ?? '');
  const province = normalizeWhitespace(input.provinceName ?? '');

  if (village) parts.push(village);
  if (district) parts.push(district);
  if (regency) parts.push(regency);
  if (province) parts.push(province);
  if (postal) parts.push(postal);

  if (parts.length === 0 && input.legacy_alamat) {
    return normalizeWhitespace(input.legacy_alamat);
  }

  return parts.join(', ');
}

export interface AddressDuplicationCheckResult {
  valid: boolean;
  warnings: string[];
}

/**
 * Memvalidasi agar input manual (street_address, house_number) tidak mengulang informasi wilayah
 * administratif yang sudah dipilih di dropdown (Kelurahan/Desa, Kecamatan, Kabupaten/Kota, Provinsi),
 * maupun memasukkan RT/RW/Kode Pos ke kolom jalan.
 *
 * Nama jalan yang kebetulan mengandung nama wilayah (mis. "Jalan Pabelan", "Jl. Kartasura Raya")
 * TIDAK dianggap sebagai duplikasi.
 */
export function validateNoRegionDuplication(
  streetAddress: string | undefined | null,
  houseNumber: string | undefined | null,
  regions: WilayahNames
): AddressDuplicationCheckResult {
  const warnings: string[] = [];
  const combinedManual = [streetAddress ?? '', houseNumber ?? '']
    .map((s) => normalizeWhitespace(s))
    .filter(Boolean)
    .join(', ');

  if (!combinedManual) {
    return { valid: true, warnings };
  }

  // 1. Cek jika pengguna memasukkan label RT/RW atau Kode Pos di kolom jalan
  if (/\b(?:rt|rw)\s*\.?\s*\d{1,3}\b/i.test(combinedManual)) {
    warnings.push('Jangan masukkan informasi RT/RW di kolom Nama Jalan. Gunakan kolom RT dan RW yang tersedia.');
  }
  if (/\bkode\s*pos\b/i.test(combinedManual)) {
    warnings.push('Jangan masukkan Kode Pos di kolom Nama Jalan. Gunakan kolom Kode Pos yang tersedia.');
  }

  const regionChecks: Array<{ label: string; fullName?: string | null; prefixRegex: RegExp }> = [
    {
      label: 'Kelurahan/Desa',
      fullName: regions.villageName,
      prefixRegex: /\b(?:kelurahan|kel\.?|desa|ds\.?)\s+/i
    },
    {
      label: 'Kecamatan',
      fullName: regions.districtName,
      prefixRegex: /\b(?:kecamatan|kec\.?)\s+/i
    },
    {
      label: 'Kabupaten/Kota',
      fullName: regions.regencyName,
      prefixRegex: /\b(?:kabupaten|kab\.?|kota)\s+/i
    },
    {
      label: 'Provinsi',
      fullName: regions.provinceName,
      prefixRegex: /\b(?:provinsi|prov\.?)\s+/i
    }
  ];

  // Pisahkan berdasarkan tanda koma/titik koma/garis miring untuk memeriksa segmen wilayah terpisah
  const segments = combinedManual
    .split(/[,;/]+/)
    .map((seg) => normalizeWhitespace(seg).toLowerCase())
    .filter(Boolean);

  for (const item of regionChecks) {
    const rawName = normalizeWhitespace(item.fullName ?? '');
    if (!rawName) continue;
    const coreName = stripRegionPrefix(rawName);
    if (!coreName || coreName.length < 2) continue;

    const escapedCore = escapeRegex(coreName);
    const escapedFull = escapeRegex(rawName);

    // Pola eksplisit: "Kelurahan Pabelan", "Kec. Kartasura", "Kab. Sukoharjo", "Provinsi Jawa Tengah"
    const explicitAdminPattern = new RegExp(
      `(?:${item.prefixRegex.source})${escapedCore}\\b`,
      'i'
    );
    // Pola nama penuh kabupaten/kota misalnya "Kabupaten Sukoharjo" atau "Kota Surakarta"
    const fullRegionPattern =
      rawName.toLowerCase() !== coreName.toLowerCase()
        ? new RegExp(`\\b${escapedFull}\\b`, 'i')
        : null;

    const hasExplicitLabel =
      explicitAdminPattern.test(combinedManual) ||
      (fullRegionPattern ? fullRegionPattern.test(combinedManual) : false);

    // Segmen terpisah yang persis sama dengan nama wilayah (mis. "Jalan Merdeka, Pabelan" -> segmen "pabelan")
    // Namun "Jalan Pabelan" adalah satu segmen yang diawali "jalan ", bukan sama persis dengan "pabelan".
    const hasStandaloneSegment = segments.some(
      (seg) => seg === coreName.toLowerCase() || seg === rawName.toLowerCase()
    );

    if (hasExplicitLabel || hasStandaloneSegment) {
      warnings.push(
        `Nama ${item.label} "${rawName}" tidak perlu diulang di input manual karena sudah dipilih pada dropdown wilayah.`
      );
    }
  }

  return {
    valid: warnings.length === 0,
    warnings
  };
}
