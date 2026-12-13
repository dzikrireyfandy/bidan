import React, { useCallback, useEffect, useState } from 'react';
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
import { Pagination } from '../../common/Pagination';
import { NotifyFn } from '../helpers';

interface PegawaiViewProps {
  notify: NotifyFn;
}

interface StafRow {
  staf_id: string;
  nip: string;
  nama: string;
  jenis_kelamin: string;
  tgl_lahir: string;
  no_telepon?: string | null;
  alamat?: string | null;
  profesi_id: string;
  profesi_nama?: string | null;
  unit_id?: string | null;
  unit_nama?: string | null;
  jabatan?: string | null;
  status_kepegawaian?: string | null;
  tgl_masuk?: string | null;
  aktif: boolean;
  email?: string | null;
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

const emptyStafForm = {
  nip: '',
  nama: '',
  jenis_kelamin: 'P' as 'L' | 'P',
  tgl_lahir: '',
  no_telepon: '',
  email: '',
  profesi_id: '',
  unit_id: '',
  jabatan: 'Bidan Pelaksana',
  status_kepegawaian: 'TETAP',
  tgl_masuk: getTodayIsoWib(),
  aktif: true
};

export const PegawaiView: React.FC<PegawaiViewProps> = ({ notify }) => {
  const [rows, setRows] = useState<StafRow[]>([]);
  const [profesiList, setProfesiList] = useState<Array<{ profesi_id: string; nama: string }>>([]);
  const [unitList, setUnitList] = useState<Array<{ unit_id: string; nama: string }>>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StafRow | null>(null);
  const [form, setForm] = useState({ ...emptyStafForm });
  const [address, setAddress] = useState<StructuredAddressValue>({ ...EMPTY_ADDRESS });
  const [dupWarnings, setDupWarnings] = useState<string[]>([]);
  const [dobError, setDobError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchRefs = useCallback(async () => {
    try {
      const [prRes, unRes] = await Promise.all([
        apiClient.post('/profesi/list', { limit: 100 }),
        apiClient.post('/unit-pelayanan/list', { limit: 100 })
      ]);
      if (Array.isArray(prRes.data?.data)) setProfesiList(prRes.data.data);
      if (Array.isArray(unRes.data?.data)) setUnitList(unRes.data.data);
    } catch {
      // Abaikan jika gagal memuat referensi sekunder
    }
  }, []);

  const fetchStaf = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiClient.post('/staf/list', {
        page,
        limit: perPage,
        search: searchTerm.trim() || undefined
      });
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      const meta = res.data?.meta;
      setRows(list);
      setTotal(Number(meta?.total ?? list.length));
      const nextLast = Math.max(1, Number(meta?.last_page ?? meta?.total_pages ?? 1));
      setLastPage(nextLast);
      if (page > nextLast) setPage(nextLast);
    } catch (err) {
      setErrorMsg(pesanErrorApi(err, 'Gagal memuat data pegawai.'));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, searchTerm]);

  useEffect(() => {
    void fetchRefs();
  }, [fetchRefs]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchStaf();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchStaf]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyStafForm,
      profesi_id: profesiList[0]?.profesi_id || '',
      unit_id: unitList[0]?.unit_id || '',
      tgl_masuk: getTodayIsoWib()
    });
    setAddress({ ...EMPTY_ADDRESS });
    setDobError('');
    setPhoneError('');
    setEmailError('');
    setDupWarnings([]);
    setModalOpen(true);
  };

  const openEdit = (row: StafRow) => {
    const dobClean = row.tgl_lahir ? String(row.tgl_lahir).split('T')[0] ?? '' : '';
    setEditing(row);
    setForm({
      nip: String(row.nip || ''),
      nama: String(row.nama || ''),
      jenis_kelamin: String(row.jenis_kelamin || 'P').toUpperCase().startsWith('L') ? 'L' : 'P',
      tgl_lahir: dobClean,
      no_telepon: String(row.no_telepon || ''),
      email: String(row.email || ''),
      profesi_id: String(row.profesi_id || profesiList[0]?.profesi_id || ''),
      unit_id: String(row.unit_id || unitList[0]?.unit_id || ''),
      jabatan: String(row.jabatan || ''),
      status_kepegawaian: String(row.status_kepegawaian || 'TETAP'),
      tgl_masuk: row.tgl_masuk ? String(row.tgl_masuk).split('T')[0] ?? getTodayIsoWib() : getTodayIsoWib(),
      aktif: row.aktif !== false
    });
    setAddress({
      province_id: String(row.province_id || ''),
      regency_id: String(row.regency_id || ''),
      district_id: String(row.district_id || ''),
      village_id: String(row.village_id || ''),
      province_name: String(row.province_name || ''),
      regency_name: String(row.regency_name || ''),
      district_name: String(row.district_name || ''),
      village_name: String(row.village_name || ''),
      street_address: String(row.street_address || ''),
      house_number: String(row.house_number || ''),
      rt: String(row.rt || ''),
      rw: String(row.rw || ''),
      postal_code: String(row.postal_code || ''),
      alamat: String(row.alamat || '')
    });
    setDobError(dobClean ? validateBirthdate(dobClean, true) || '' : '');
    setPhoneError('');
    setEmailError('');
    setDupWarnings([]);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dErr = validateBirthdate(form.tgl_lahir, true);
    const pErr = form.no_telepon.trim() ? validatePhone(form.no_telepon, false) : null;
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
    const isLegacyOnly = Boolean(editing?.alamat) && !hasRegion;
    if (!isLegacyOnly && (!address.province_id || !address.regency_id || !address.district_id || !address.village_id || !address.street_address.trim())) {
      notify('Pilih Provinsi, Kabupaten/Kota, Kecamatan, Kelurahan/Desa, dan isi Nama Jalan.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        nip: form.nip.trim(),
        nama: form.nama.trim(),
        jenis_kelamin: form.jenis_kelamin,
        tgl_lahir: form.tgl_lahir,
        no_telepon: form.no_telepon.trim() || undefined,
        email: form.email.trim() ? normalizeEmail(form.email) : undefined,
        profesi_id: form.profesi_id,
        unit_id: form.unit_id || undefined,
        jabatan: form.jabatan.trim() || undefined,
        status_kepegawaian: form.status_kepegawaian.trim() || 'TETAP',
        tgl_masuk: form.tgl_masuk || getTodayIsoWib(),
        aktif: form.aktif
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
      } else if (isLegacyOnly && editing?.alamat) {
        payload.alamat = editing.alamat;
      }

      if (editing) {
        await apiClient.patch(`/staf/${editing.staf_id}`, payload);
        notify(`Data pegawai "${form.nama.trim()}" berhasil diperbarui.`, 'success');
      } else {
        await apiClient.post('/staf', payload);
        notify(`Data pegawai "${form.nama.trim()}" berhasil ditambahkan.`, 'success');
      }
      setModalOpen(false);
      await fetchStaf();
    } catch (err) {
      notify(pesanErrorApi(err, 'Gagal menyimpan data pegawai.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Data Pegawai &amp; Tenaga Kesehatan</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>Total {total.toLocaleString('id-ID')} pegawai tercatat</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            className="dash-input"
            placeholder="Cari nama, NIP, jabatan, alamat..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            style={{ width: '240px' }}
          />
          <button
            type="button"
            onClick={openCreate}
            className="btn btn-primary"
            style={{ fontSize: '0.8125rem', padding: '0.55rem 0.95rem' }}
          >
            Tambah Pegawai
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={{ margin: '0.75rem 1.25rem 0', padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#b91c1c', fontSize: '0.82rem' }}>
          {errorMsg}
        </div>
      )}

      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th>NIP</th>
              <th>Nama Pegawai</th>
              <th>Profesi / Jabatan</th>
              <th>Tgl Lahir</th>
              <th>Telepon</th>
              <th>Alamat</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b' }}>
                  Memuat data pegawai...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b' }}>
                  Belum ada data pegawai.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.staf_id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.nip}</td>
                  <td style={{ fontWeight: 600 }}>{r.nama}</td>
                  <td style={{ color: '#475569' }}>{r.profesi_nama || r.jabatan || '-'}</td>
                  <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                    {r.tgl_lahir ? new Date(r.tgl_lahir).toLocaleDateString('id-ID') : '-'}
                  </td>
                  <td style={{ color: '#475569' }}>{r.no_telepon || '-'}</td>
                  <td style={{ color: '#64748b', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.alamat || ''}>
                    {r.alamat || '-'}
                  </td>
                  <td>
                    <span className={`dash-badge ${r.aktif ? 'dash-badge-success' : 'dash-badge-neutral'}`}>
                      {r.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem' }}
                      onClick={() => openEdit(r)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={page}
        totalPages={lastPage}
        perPage={perPage}
        total={total}
        onPageChange={setPage}
        onPerPageChange={(nextLimit) => {
          setPerPage(nextLimit);
          setPage(1);
        }}
      />

      {modalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="dash-card" style={{ maxWidth: '680px', width: '100%', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {editing ? 'Edit Data Pegawai' : 'Tambah Pegawai Baru'}
              </h3>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="dash-grid-2" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label className="dash-label">NIP *</label>
                  <input
                    type="text"
                    required
                    className="dash-input"
                    value={form.nip}
                    onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  />
                </div>
                <div>
                  <label className="dash-label">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    className="dash-input"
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
                  <label className="dash-label">Profesi *</label>
                  <select
                    required
                    className="dash-select"
                    value={form.profesi_id}
                    onChange={(e) => setForm({ ...form, profesi_id: e.target.value })}
                  >
                    <option value="">-- Pilih Profesi --</option>
                    {profesiList.map((pr) => (
                      <option key={pr.profesi_id} value={pr.profesi_id}>
                        {pr.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="dash-grid-3" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label className="dash-label">Unit Pelayanan</label>
                  <select
                    className="dash-select"
                    value={form.unit_id}
                    onChange={(e) => setForm({ ...form, unit_id: e.target.value })}
                  >
                    <option value="">-- Pilih Unit --</option>
                    {unitList.map((u) => (
                      <option key={u.unit_id} value={u.unit_id}>
                        {u.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="dash-label">Jabatan</label>
                  <input
                    type="text"
                    className="dash-input"
                    value={form.jabatan}
                    onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                  />
                </div>
                <div>
                  <label className="dash-label">Tanggal Masuk *</label>
                  <input
                    type="date"
                    required
                    className="dash-input"
                    value={form.tgl_masuk}
                    onChange={(e) => setForm({ ...form, tgl_masuk: e.target.value })}
                  />
                </div>
              </div>

              <div className="dash-grid-2" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label className="dash-label">Nomor Telepon</label>
                  <input
                    type="tel"
                    maxLength={13}
                    className="dash-input"
                    value={form.no_telepon}
                    onChange={(e) => {
                      const sanitized = sanitizePhoneInput(e.target.value);
                      setForm({ ...form, no_telepon: sanitized });
                      setPhoneError(sanitized ? validatePhone(sanitized, false) || '' : '');
                    }}
                  />
                  {phoneError && (
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.73rem', color: '#dc2626', fontWeight: 600 }}>{phoneError}</p>
                  )}
                </div>
                <div>
                  <label className="dash-label">Email</label>
                  <input
                    type="email"
                    className="dash-input"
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

              <div style={{ marginBottom: '1rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.65rem' }}>
                  Alamat Domisili Indonesia
                </div>
                <AddressInput
                  value={address}
                  onChange={setAddress}
                  legacyAlamat={editing?.alamat}
                  required
                  onValidationChange={setDupWarnings}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary" disabled={submitting}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Pegawai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PegawaiView;
