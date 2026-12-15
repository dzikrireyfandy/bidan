export type Peran = 'SUPERADMIN' | 'ADMIN_LOKAL' | 'DOKTER' | 'STAFF' | 'PASIEN';

export interface PaginationMeta {
  current_page?: number;
  per_page?: number;
  total?: number;
  last_page?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PaginationMeta & Record<string, unknown>;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: number;
    errorId: string | null;
    message: string;
    details: unknown;
  };
}

export interface LoginResponse {
  token: string;
  peran: Peran;
  subPeran: string | null;
}

export interface AuthMeResponse {
  akun_id?: string;
  akunId?: string;
  username?: string;
  peran: Peran;
  sub_peran?: string | null;
  subPeran?: string | null;
  staf_id?: string | null;
  stafId?: string | null;
  pasien_id?: string | null;
  pasienId?: string | null;
  nama?: string;
  email?: string | null;
}

export interface ProfilRumahSakit {
  rumah_sakit_id: string;
  kode_rs: string;
  nama: string;
  kelas: string;
  jenis: string;
  no_izin: string;
  alamat: string;
  telepon: string;
  nama_direktur?: string | null;
}

export interface GedungItem {
  gedung_id: string;
  kode: string;
  nama: string;
  jumlah_lantai: number;
}

export interface UnitPelayananItem {
  unit_id: string;
  kode: string;
  nama: string;
  jenis: string;
  aktif?: boolean | number;
  jumlah_ruangan?: number;
  jumlah_layanan?: number;
  jumlah_staf?: number;
}

export interface DokterDirektoriItem {
  staf_id: string;
  nip: string;
  nama: string;
  jenis_kelamin: string;
  jabatan: string;
  profesi_kode: string;
  profesi_nama: string;
  spesialisasi_kode?: string | null;
  spesialisasi_nama?: string | null;
  no_str?: string | null;
  no_sip?: string | null;
  unit_id?: string | null;
  unit_kode?: string | null;
  unit_nama?: string | null;
  jadwal_aktif_count: number;
}

export interface KetersediaanKamarItem {
  ruangan_id: string;
  ruangan_kode: string;
  nama_ruangan: string;
  lantai: number;
  nama_gedung?: string | null;
  kelas_id: string;
  kelas_kode: string;
  nama_kelas: string;
  urutan: number;
  total_bed: number;
  bed_kosong: number;
  bed_terisi: number;
  bed_pemeliharaan: number;
}

export interface AmbulansItem {
  ambulans_id: string;
  aset_id?: string | null;
  plat_nomor: string;
  jenis: string;
  tahun: number;
  kapasitas: number;
  status: string;
  tgl_kir_berikutnya: string;
}

export interface DirektoriRumahSakitResponse {
  profil_rs: ProfilRumahSakit | null;
  gedung: GedungItem[];
  unit_pelayanan: UnitPelayananItem[];
  dokter: DokterDirektoriItem[];
  ketersediaan_kamar: KetersediaanKamarItem[];
  ambulans: AmbulansItem[];
  ringkasan: {
    total_unit: number;
    total_dokter: number;
    total_bed: number;
    bed_kosong: number;
    bed_terisi: number;
    ambulans_siap: number;
    total_ambulans: number;
  };
}

export interface JadwalPublikItem {
  jadwal_id: string;
  staf_id: string;
  unit_id: string;
  ruangan_id: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  kuota_maks: number;
  durasi_per_pasien: number;
  kuota_terisi: number;
  sisa_kuota: number;
  nama_staf?: string;
  jabatan_staf?: string;
  spesialisasi?: string | null;
  nama_unit?: string;
  kode_unit?: string;
  nama_ruangan?: string;
  lantai_ruangan?: number | null;
}

export interface LayananPublikItem {
  layanan_id: string;
  unit_id: string;
  kode: string;
  nama: string;
  kategori: string;
  satuan?: string;
  kode_icd9?: string;
  harga: number;
}

export interface KontenPublikItem {
  konten_id: string;
  tipe: string;
  judul: string;
  isi: string;
  media_url?: string;
  urutan?: number;
  terbit?: boolean | number;
  updated_at?: string;
}

export interface Ruangan {
  ruangan_id: string;
  unit_id: string;
  gedung_id: string | null;
  kode: string;
  nama: string;
  jenis: string;
  lantai: number | null;
  kapasitas: number;
  status: string;
}
