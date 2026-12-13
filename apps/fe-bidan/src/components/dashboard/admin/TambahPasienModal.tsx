import React, { useEffect, useState } from 'react';
import { apiClient } from '../../../api/client';
import { pesanErrorApi } from '../../../api/errors';
import {
  getMinBirthDateIsoWib,
  getTodayIsoWib,
  normalizeEmail,
  sanitizePhoneInput,
  validateBirthdate,
  validateEmail,
  validatePhone
} from '../../../utils/validators';
import { AddressInput, EMPTY_ADDRESS, type StructuredAddressValue } from '../../common/AddressInput';
import { NotifyFn } from '../helpers';

export interface PasienInitialData {
  pasien_id: string;
  nik: string;
  nama: string;
  jenis_kelamin: 'L' | 'P' | string;
  tgl_lahir: string;
  tempat_lahir?: string | null;
  no_telepon?: string | null;
  email?: string | null;
  gol_darah?: string | null;
  status_pernikahan?: string | null;
  pekerjaan?: string | null;
  jenis_pembayaran?: 'MANDIRI' | 'BPJS' | 'ASURANSI' | string;
  alamat?: string | null;
  province_id?: string | null;
  regency_id?: string | null;
  district_id?: string | null;
  village_id?: string | null;
  province_name?: string | null;
  regency_name?: string | null;
  district_name?: string | null;
  village_name?: string | null;
  street_address?: string | null;
  house_number?: string | null;
  rt?: string | null;
  rw?: string | null;
  postal_code?: string | null;
}

interface TambahPasienModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  notify: NotifyFn;
  initialData?: PasienInitialData | null;
}

const emptyForm = {
  nik: '',
  nama: '',
  jenis_kelamin: 'P' as 'L' | 'P',
  tgl_lahir: '',
  tempat_lahir: '',
  no_telepon: '',
  email: '',
  gol_darah: 'O',
  status_pernikahan: 'MENIKAH',
  pekerjaan: 'Lainnya',
  jenis_pembayaran: 'MANDIRI' as 'MANDIRI' | 'BPJS' | 'ASURANSI'
};

export const TambahPasienModal: React.FC<TambahPasienModalProps> = ({
  open,
  onClose,
  onSaved,
  notify,
  initialData = null
}) => {
  const isEditMode = Boolean(initialData?.pasien_id);
  const [form, setForm] = useState({ ...emptyForm });
  const [address, setAddress] = useState<StructuredAddressValue>({ ...EMPTY_ADDRESS });
  const [dupWarnings, setDupWarnings] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [phoneError, setPhoneError] = useState<string>('');
  const [emailError, setEmailError] = useState<string>('');
  const [dobError, setDobError] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      const dobClean = initialData.tgl_lahir ? String(initialData.tgl_lahir).split('T')[0] ?? '' : '';
      setForm({
        nik: String(initialData.nik || '').trim(),
        nama: String(initialData.nama || '').trim(),
        jenis_kelamin: String(initialData.jenis_kelamin || 'P').toUpperCase().startsWith('L') ? 'L' : 'P',
        tgl_lahir: dobClean,
        tempat_lahir: String(initialData.tempat_lahir || ''),
        no_telepon: String(initialData.no_telepon || ''),
        email: String(initialData.email || ''),
        gol_darah: String(initialData.gol_darah || 'O'),
        status_pernikahan: String(initialData.status_pernikahan || 'MENIKAH'),
        pekerjaan: String(initialData.pekerjaan || 'Lainnya'),
        jenis_pembayaran: (initialData.jenis_pembayaran as 'MANDIRI' | 'BPJS' | 'ASURANSI') || 'MANDIRI'
      });
      setAddress({
        province_id: String(initialData.province_id || ''),
        regency_id: String(initialData.regency_id || ''),
        district_id: String(initialData.district_id || ''),
        village_id: String(initialData.village_id || ''),
        province_name: String(initialData.province_name || ''),
        regency_name: String(initialData.regency_name || ''),
        district_name: String(initialData.district_name || ''),
        village_name: String(initialData.village_name || ''),
        street_address: String(initialData.street_address || ''),
        house_number: String(initialData.house_number || ''),
        rt: String(initialData.rt || ''),
        rw: String(initialData.rw || ''),
        postal_code: String(initialData.postal_code || ''),
        alamat: String(initialData.alamat || '')
      });
      setDobError(dobClean ? validateBirthdate(dobClean, true) || '' : '');
    } else {
      setForm({ ...emptyForm });
      setAddress({ ...EMPTY_ADDRESS });
      setDobError('');
    }
    setPhoneError('');
    setEmailError('');
    setDupWarnings([]);
  }, [open, initialData]);

  if (!open) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="dash-card" style={{ maxWidth: '680px', width: '100%', maxHeight: '92vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
              {isEditMode ? 'Edit Data Pasien' : 'Tambah Pasien Baru'}
            </h3>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (form.nik.trim().length !== 16) {
              notify('NIK wajib berjumlah 16 digit angka.', 'error');
              return;
            }
            const dErr = validateBirthdate(form.tgl_lahir, true);
            const pErr = validatePhone(form.no_telepon, true);
            const eErr = form.email.trim() ? validateEmail(form.email, false) : null;
            setDobError(dErr || '');
            setPhoneError(pErr || '');
            setEmailError(eErr || '');
            if (dErr) {
              notify(dErr, 'error');
              return;
            }
            if (pErr) {
              notify(pErr, 'error');
              return;
            }
            if (eErr) {
              notify(eErr, 'error');
              return;
            }
            if (dupWarnings.length > 0) {
              notify(dupWarnings[0] ?? 'Periksa kembali input alamat.', 'error');
              return;
            }

            const hasRegion = Boolean(address.province_id || address.regency_id || address.district_id || address.village_id);
            const isLegacyOnly = isEditMode && Boolean(initialData?.alamat) && !hasRegion;
            if (!isLegacyOnly && (!address.province_id || !address.regency_id || !address.district_id || !address.village_id || !address.street_address.trim())) {
              notify('Pilih Provinsi, Kabupaten/Kota, Kecamatan, Kelurahan/Desa, dan isi Nama Jalan.', 'error');
              return;
            }

            setSubmitting(true);
            try {
              const payload: Record<string, unknown> = {
                nik: form.nik.trim(),
                nama: form.nama.trim(),
                jenis_kelamin: form.jenis_kelamin,
                tgl_lahir: form.tgl_lahir,
                tempat_lahir: form.tempat_lahir.trim() || '-',
                no_telepon: form.no_telepon.trim(),
                gol_darah: form.gol_darah.trim() || 'O',
                status_pernikahan: form.status_pernikahan.trim() || 'MENIKAH',
                pekerjaan: form.pekerjaan.trim() || 'Lainnya',
                jenis_pembayaran: form.jenis_pembayaran,
                email: form.email.trim() ? normalizeEmail(form.email) : undefined
              };

              if (hasRegion) {
                payload.province_id = address.province_id;
                payload.regency_id = address.regency_id;
                payload.district_id = address.district_id;
                payload.village_id = address.village_id;
                payload.street_address = address.street_address.trim();
                payload.house_number = address.house_number.trim() || null;
                payload.rt = address.rt.trim() || null;
                payload.rw = address.rw.trim() || null;
                payload.postal_code = address.postal_code.trim() || null;
              } else if (isLegacyOnly && initialData?.alamat) {
                payload.alamat = initialData.alamat;
              }

              if (isEditMode && initialData) {
                await apiClient.patch(`/pasien/${initialData.pasien_id}`, payload);
                notify(`Data pasien "${form.nama.trim()}" berhasil diperbarui.`, 'success');
              } else {
                await apiClient.post('/pasien/walk-in', {
                  ...payload,
                  tanpa_kunjungan: true
                });
                notify(
                  `Data pasien "${form.nama.trim()}" (${form.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}) berhasil disimpan.`,
                  'success'
                );
              }

              onSaved();
              onClose();
            } catch (err) {
              notify(pesanErrorApi(err, isEditMode ? 'Gagal memperbarui data pasien.' : 'Gagal menyimpan data pasien baru.'), 'error');
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <div className="dash-grid-2" style={{ marginBottom: '0.85rem' }}>
            <div>
              <label className="dash-label">NIK (16 Digit) *</label>
              <input
                type="text"
                required
                maxLength={16}
                className="dash-input"
                placeholder="16 digit NIK KTP"
                value={form.nik}
                onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
              />
            </div>
            <div>
              <label className="dash-label">Nama Lengkap Pasien *</label>
              <input
                type="text"
                required
                className="dash-input"
                placeholder="Nama sesuai KTP"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
              />
            </div>
          </div>

          <div className="dash-grid-3" style={{ marginBottom: '0.85rem' }}>
            <div>
              <label className="dash-label">Jenis Kelamin *</label>
              <select
                required
                className="dash-select"
                value={form.jenis_kelamin}
                onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value as 'L' | 'P' })}
              >
                <option value="P">Perempuan (P)</option>
                <option value="L">Laki-laki (L)</option>
              </select>
            </div>
            <div>
              <label className="dash-label">Tanggal Lahir *</label>
              <input
                type="date"
                required
                min={getMinBirthDateIsoWib()}
                max={getTodayIsoWib()}
                className="dash-input"
                value={form.tgl_lahir}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({ ...form, tgl_lahir: val });
                  setDobError(val ? validateBirthdate(val, true) || '' : '');
                }}
              />
              {dobError && (
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.73rem', color: '#dc2626', fontWeight: 600 }}>{dobError}</p>
              )}
            </div>
            <div>
              <label className="dash-label">Tempat Lahir</label>
              <input
                type="text"
                className="dash-input"
                placeholder="Kota Jambi"
                value={form.tempat_lahir}
                onChange={(e) => setForm({ ...form, tempat_lahir: e.target.value })}
              />
            </div>
          </div>

          <div className="dash-grid-2" style={{ marginBottom: '0.85rem' }}>
            <div>
              <label className="dash-label">Nomor Telepon / WhatsApp *</label>
              <input
                type="tel"
                required
                maxLength={13}
                className="dash-input"
                placeholder="08xxxxxxxxxx (10-13 digit)"
                value={form.no_telepon}
                onChange={(e) => {
                  const sanitized = sanitizePhoneInput(e.target.value);
                  setForm({ ...form, no_telepon: sanitized });
                  setPhoneError(sanitized ? validatePhone(sanitized, true) || '' : '');
                }}
              />
              {phoneError && (
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.73rem', color: '#dc2626', fontWeight: 600 }}>{phoneError}</p>
              )}
            </div>
            <div>
              <label className="dash-label">Email (Opsional)</label>
              <input
                type="email"
                className="dash-input"
                placeholder="pasien@email.com / mahasiswa@kampus.ac.id"
                value={form.email}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({ ...form, email: val });
                  setEmailError(val.trim() ? validateEmail(val, false) || '' : '');
                }}
              />
              {emailError && (
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.73rem', color: '#dc2626', fontWeight: 600 }}>{emailError}</p>
              )}
            </div>
          </div>

          {isEditMode && (
            <div className="dash-grid-3" style={{ marginBottom: '0.85rem' }}>
              <div>
                <label className="dash-label">Gol. Darah</label>
                <select
                  className="dash-select"
                  value={form.gol_darah}
                  onChange={(e) => setForm({ ...form, gol_darah: e.target.value })}
                >
                  {['A', 'B', 'AB', 'O', '-'].map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="dash-label">Status Pernikahan</label>
                <select
                  className="dash-select"
                  value={form.status_pernikahan}
                  onChange={(e) => setForm({ ...form, status_pernikahan: e.target.value })}
                >
                  <option value="MENIKAH">Menikah</option>
                  <option value="BELUM_MENIKAH">Belum Menikah</option>
                  <option value="CERAI">Cerai</option>
                </select>
              </div>
              <div>
                <label className="dash-label">Jalur Pembayaran</label>
                <select
                  className="dash-select"
                  value={form.jenis_pembayaran}
                  onChange={(e) => setForm({ ...form, jenis_pembayaran: e.target.value as 'MANDIRI' | 'BPJS' | 'ASURANSI' })}
                >
                  <option value="MANDIRI">MANDIRI</option>
                  <option value="BPJS">BPJS</option>
                  <option value="ASURANSI">ASURANSI</option>
                </select>
              </div>
            </div>
          )}

          <div style={{ marginBottom: '1.25rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.65rem' }}>
              Alamat Domisili Indonesia
            </div>
            <AddressInput
              value={address}
              onChange={setAddress}
              legacyAlamat={isEditMode ? initialData?.alamat : null}
              required
              onValidationChange={setDupWarnings}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={submitting}>
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Menyimpan...' : isEditMode ? 'Simpan Perubahan' : 'Simpan Data Pasien'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TambahPasienModal;
