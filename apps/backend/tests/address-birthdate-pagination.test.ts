import { calculateAgeYears, validateBirthdate } from '../src/utils/birthdate';
import { formatStructuredAddress, validateNoRegionDuplication } from '../src/utils/address';
import { registerPasienSchema } from '../src/validation/auth';
import { updatePasienSchema, walkInSchema } from '../src/validation/pasien';
import WilayahRepository from '../src/repositories/wilayah.repository';
import { LaporanService } from '../src/services/laporan.service';
import { PasienService } from '../src/services/pasien.service';

describe('Validasi Tanggal Lahir (Maksimal 130 Tahun)', () => {
  const refDate = new Date('2026-12-13T10:00:00+07:00');

  it('menerima tanggal lahir normal', () => {
    const res = validateBirthdate('1995-05-15', refDate);
    expect(res.valid).toBe(true);
    expect(res.ageYears).toBe(31);
  });

  it('menerima tanggal lahir tepat pada batas usia 130 tahun', () => {
    const res = validateBirthdate('1896-12-13', refDate);
    expect(res.valid).toBe(true);
    expect(res.ageYears).toBe(130);
  });

  it('menolak tanggal lahir jika usia 130 tahun lebih 1 hari (memperhitungkan bulan & tanggal)', () => {
    const res = validateBirthdate('1896-12-12', refDate);
    expect(res.valid).toBe(false);
    expect(res.message).toContain('130 tahun');
  });

  it('menerima tanggal lahir yang tahunnya selisih 131 tahun tetapi belum ulang tahun ke-131? Tidak, 1895-12-14 sudah 130 tahun lebih', () => {
    expect(calculateAgeYears('1895-12-14', '2026-12-13')).toBe(130);
    // 1896-12-14 pada 2026-12-13 berusia 129 tahun -> valid
    expect(validateBirthdate('1896-12-14', refDate).valid).toBe(true);
  });

  it('menolak tanggal lahir di masa depan', () => {
    const res = validateBirthdate('2026-12-14', refDate);
    expect(res.valid).toBe(false);
    expect(res.message).toContain('hari ini');
  });

  it('menolak tanggal kalender tidak valid', () => {
    const res = validateBirthdate('2024-02-30', refDate);
    expect(res.valid).toBe(false);
  });

  it('menolak tanggal lahir > 130 tahun pada skema Zod backend (register, walk-in, update)', () => {
    const regFail = registerPasienSchema.safeParse({
      password: 'Password123',
      nik: '1234567890123456',
      nama: 'Budi Santoso',
      email: 'budi@example.com',
      no_hp: '081234567890',
      tgl_lahir: '1850-01-01'
    });
    expect(regFail.success).toBe(false);

    const walkinFail = walkInSchema.safeParse({
      nik: '1234567890123456',
      nama: 'Budi Santoso',
      jenis_kelamin: 'L',
      tgl_lahir: '1850-01-01',
      alamat: 'Jl. Merdeka',
      no_telepon: '081234567890',
      tanpa_kunjungan: true
    });
    expect(walkinFail.success).toBe(false);

    const updateFail = updatePasienSchema.safeParse({
      tgl_lahir: '2099-01-01'
    });
    expect(updateFail.success).toBe(false);
  });
});

describe('Validasi Anti-Duplikasi & Pemformatan Alamat Indonesia', () => {
  const regions = {
    provinceName: 'Jawa Tengah',
    regencyName: 'Kabupaten Sukoharjo',
    districtName: 'Kartasura',
    villageName: 'Pabelan'
  };

  it('mengizinkan nama jalan yang kebetulan mengandung nama kelurahan (mis. Jalan Pabelan)', () => {
    const check = validateNoRegionDuplication('Jalan Pabelan', '15', regions);
    expect(check.valid).toBe(true);
    expect(check.warnings).toHaveLength(0);
  });

  it('menolak pengulangan nama wilayah eksplisit di kolom jalan', () => {
    const checkKel = validateNoRegionDuplication('Jalan Slamet Riyadi, Kelurahan Pabelan', '', regions);
    expect(checkKel.valid).toBe(false);

    const checkSeg = validateNoRegionDuplication('Jalan Slamet Riyadi, Pabelan, Kartasura', '', regions);
    expect(checkSeg.valid).toBe(false);

    const checkRt = validateNoRegionDuplication('Jalan Slamet Riyadi RT 02', '', regions);
    expect(checkRt.valid).toBe(false);
  });

  it('merangkai alamat lengkap terstruktur tanpa pengulangan wilayah', () => {
    const formatted = formatStructuredAddress({
      ...regions,
      street_address: 'Jalan Slamet Riyadi',
      house_number: '15',
      rt: '2',
      rw: '03',
      postal_code: '57169'
    });
    expect(formatted).toBe(
      'Jalan Slamet Riyadi No. 15, RT 02/RW 03, Kelurahan Pabelan, Kecamatan Kartasura, Kabupaten Sukoharjo, Jawa Tengah, 57169'
    );
  });
});

describe('Wilayah Indonesia Cascading, Edit Pasien, & Activity Log CSV', () => {
  it('WilayahRepository mengembalikan hierarki Provinsi -> Kabupaten -> Kecamatan -> Kelurahan', async () => {
    const repo = new WilayahRepository();
    const provs = await repo.listProvinces('Jawa Tengah');
    expect(provs.length).toBeGreaterThan(0);
    const jateng = provs[0]!;
    const regs = await repo.listRegencies(jateng.id, 'Sukoharjo');
    expect(regs.length).toBeGreaterThan(0);
    const skh = regs[0]!;
    const dists = await repo.listDistricts(skh.id, 'Kartasura');
    expect(dists.length).toBeGreaterThan(0);
    const kts = dists[0]!;
    const vils = await repo.listVillages(kts.id, 'Pabelan');
    expect(vils.length).toBeGreaterThan(0);
    const pabelan = vils[0]!;
    const resolved = await repo.resolveHierarchy(jateng.id, skh.id, kts.id, pabelan.id);
    expect(resolved?.village_name).toMatch(/Pabelan/i);
  });

  it('LaporanService.exportAuditCsv menghasilkan CSV UTF-8 BOM dengan escaping karakter khusus', async () => {
    const mockRepo = {
      listAuditForExport: jest.fn().mockResolvedValue([
        {
          log_id: 1,
          waktu: '2026-12-13T03:00:00.000Z',
          user_ref: 'admin',
          peran: 'SUPERADMIN',
          aksi: 'UPDATE',
          tabel: 'Pasien',
          id_baris: 'abc-123',
          ip_address: '127.0.0.1',
          keterangan: 'Ubah alamat: "Jalan A, B"'
        }
      ])
    } as any;
    const svc = new LaporanService(mockRepo);
    const file = await svc.exportAuditCsv({ aksi: 'UPDATE' });
    const text = file.buffer.toString('utf8');
    expect(text.startsWith('\uFEFF')).toBe(true);
    expect(text).toContain('"Log ID","Waktu Aktivitas","Pengguna","Peran","Aksi","Target Tabel"');
    expect(text).toContain('""Jalan A, B""');
  });

  it('PasienService.updatePasien menolak NIK duplikat dan memperbarui pasien yang ada', async () => {
    const mockRepo = {
      findById: jest.fn().mockResolvedValue({
        pasien_id: 'p-1',
        nik: '1234567890123456',
        alamat: 'Alamat Lama'
      }),
      findByNikExcluding: jest.fn().mockResolvedValue('p-2'),
      updatePasien: jest.fn().mockResolvedValue({ pasien_id: 'p-1', nama: 'Nama Baru' })
    } as any;
    const svc = new PasienService(mockRepo);
    await expect(svc.updatePasien('p-1', { nik: '9999999999999999' })).rejects.toThrow(/NIK sudah terdaftar/);

    mockRepo.findByNikExcluding.mockResolvedValueOnce(null);
    const updated = await svc.updatePasien('p-1', { nama: 'Nama Baru' });
    expect(updated.nama).toBe('Nama Baru');
  });
});
