import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../../api/client';
import { pesanErrorApi } from '../../../api/errors';
import { NotifyFn } from '../helpers';
import { Pagination } from '../../common/Pagination';

interface KelolaLayananViewProps {
  notify: NotifyFn;
  onLayananChanged?: () => void;
}

interface LayananRow {
  layanan_id: string;
  unit_id?: string;
  kode: string;
  nama: string;
  kategori: string;
  satuan?: string;
  kode_icd9?: string;
  aktif: boolean;
  harga?: number;
}

const SATUAN_OPTIONS = ['Kali', 'Hari', 'Sesi', 'Kunjungan', 'Paket', 'Bulan'];

const emptyForm = {
  nama: '',
  kategori: 'KEBIDANAN',
  satuan: 'Kali',
  kode_icd9: '-',
  kode: '',
  aktif: true
};

export const KelolaLayananView: React.FC<KelolaLayananViewProps> = ({ notify, onLayananChanged }) => {
  const [rows, setRows] = useState<LayananRow[]>([]);
  const [hargaMap, setHargaMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [layananPage, setLayananPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(10);
  const [total, setTotal] = useState<number>(0);
  const [lastPage, setLastPage] = useState<number>(1);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editing, setEditing] = useState<LayananRow | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [layRes, hargaRes] = await Promise.all([
        apiClient.post('/layanan/list', {
          page: layananPage,
          limit: perPage,
          search: searchTerm.trim() || undefined
        }),
        apiClient.post('/harga/list', {})
      ]);
      const list = Array.isArray(layRes.data?.data) ? layRes.data.data : [];
      const meta = layRes.data?.meta;
      const hLayanan = Array.isArray(hargaRes.data?.data?.layanan) ? hargaRes.data.data.layanan : [];
      const map: Record<string, number> = {};
      for (const h of hLayanan) {
        if (h.layanan_id && map[String(h.layanan_id)] === undefined) {
          map[String(h.layanan_id)] = Number(h.harga || 0);
        }
      }
      setHargaMap(map);
      setRows(list);
      setTotal(Number(meta?.total ?? list.length));
      const nextLast = Math.max(1, Number(meta?.last_page ?? meta?.total_pages ?? 1));
      setLastPage(nextLast);
      if (layananPage > nextLast) setLayananPage(nextLast);
    } catch (err) {
      setError(pesanErrorApi(err, 'Gagal memuat daftar layanan medis.'));
    } finally {
      setLoading(false);
    }
  }, [layananPage, perPage, searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (row: LayananRow) => {
    setEditing(row);
    setForm({
      nama: row.nama || '',
      kategori: row.kategori || 'KEBIDANAN',
      satuan: row.satuan || 'Kali',
      kode_icd9: row.kode_icd9 || '-',
      kode: row.kode || '',
      aktif: row.aktif !== false
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const namaClean = form.nama.trim();
    if (!namaClean || namaClean.length > 100) {
      notify('Nama layanan wajib diisi dan maksimal 100 karakter.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        nama: namaClean,
        kategori: form.kategori.trim() || 'KEBIDANAN',
        satuan: form.satuan.trim() || 'Kali',
        kode_icd9: form.kode_icd9.trim() || '-',
        aktif: form.aktif
      };
      if (form.kode.trim()) payload.kode = form.kode.trim();

      if (editing) {
        await apiClient.patch(`/layanan/${editing.layanan_id}`, payload);
        notify(`Layanan "${namaClean}" berhasil diperbarui.`, 'success');
      } else {
        await apiClient.post('/layanan', payload);
        notify(`Layanan "${namaClean}" berhasil ditambahkan.`, 'success');
      }
      setModalOpen(false);
      await loadData();
      onLayananChanged?.();
    } catch (err) {
      notify(pesanErrorApi(err, 'Gagal menyimpan data layanan.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (row: LayananRow) => {
    try {
      const res = await apiClient.delete(`/layanan/${row.layanan_id}`);
      const msg = res.data?.data?.message || `Status layanan "${row.nama}" diperbarui.`;
      notify(msg, 'success');
      await loadData();
      onLayananChanged?.();
    } catch (err) {
      notify(pesanErrorApi(err, 'Gagal menghapus atau menonaktifkan layanan.'), 'error');
    }
  };

  return (
    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            Kelola Master Layanan Medis
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="dash-input"
            style={{ width: '220px' }}
            placeholder="Cari nama atau kode..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setLayananPage(1);
            }}
          />
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            Tambah Layanan
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>Memuat data layanan...</div>
      ) : error ? (
        <div style={{ padding: '1.25rem', margin: '1rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.75rem', color: '#b91c1c' }}>
          {error}
        </div>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Layanan</th>
                <th>Kategori</th>
                <th>Tarif Aktif</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Tidak ada layanan yang sesuai.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const tarif = hargaMap[row.layanan_id] ?? Number(row.harga || 0);
                  const isAktif = row.aktif !== false;
                  return (
                    <tr key={row.layanan_id} style={{ opacity: isAktif ? 1 : 0.65 }}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{row.kode}</td>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>{row.nama}</td>
                      <td>{row.kategori}</td>
                      <td>Rp {tarif.toLocaleString('id-ID')}</td>
                      <td>
                        <span className={`dash-badge ${isAktif ? 'dash-badge-success' : 'dash-badge-neutral'}`}>
                          {isAktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem' }}
                            onClick={() => openEdit(row)}
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fecaca' }}
                            onClick={() => handleDelete(row)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          <Pagination
            currentPage={layananPage}
            totalPages={lastPage}
            perPage={perPage}
            total={total}
            onPageChange={setLayananPage}
            onPerPageChange={(nextLimit) => {
              setPerPage(nextLimit);
              setLayananPage(1);
            }}
          />
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
        >
          <div className="dash-card" style={{ maxWidth: '520px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>
                {editing ? 'Ubah Layanan Medis' : 'Tambah Layanan Medis Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} style={{ fontSize: '1.25rem', color: '#64748b' }}>
                &times;
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.85rem' }}>
              <div>
                <label className="dash-label">Nama Layanan * (Maks 100 karakter, unik)</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  className="dash-input"
                  placeholder="cth: Pemeriksaan Kehamilan (ANC)"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                />
              </div>
              <div className="dash-grid-2">
                <div>
                  <label className="dash-label">Kategori *</label>
                  <select
                    className="dash-select"
                    value={form.kategori}
                    onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                  >
                    <option value="KEBIDANAN">KEBIDANAN</option>
                    <option value="UMUM">UMUM</option>
                    <option value="IMUNISASI">IMUNISASI</option>
                    <option value="KB">KB</option>
                    <option value="TINDAKAN">TINDAKAN</option>
                  </select>
                </div>
                <div>
                  <label className="dash-label">Satuan</label>
                  <select
                    className="dash-select"
                    value={form.satuan}
                    onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                  >
                    {SATUAN_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                    {form.satuan && !SATUAN_OPTIONS.includes(form.satuan) && (
                      <option value={form.satuan}>{form.satuan}</option>
                    )}
                  </select>
                </div>
              </div>
              <div className="dash-grid-2">
                <div>
                  <label className="dash-label">Kode Layanan (Opsional)</label>
                  <input
                    type="text"
                    maxLength={30}
                    className="dash-input"
                    placeholder="Otomatis bila kosong"
                    value={form.kode}
                    onChange={(e) => setForm({ ...form, kode: e.target.value })}
                  />
                </div>
                <div>
                  <label className="dash-label">Kode ICD-9</label>
                  <input
                    type="text"
                    maxLength={20}
                    className="dash-input"
                    value={form.kode_icd9}
                    onChange={(e) => setForm({ ...form, kode_icd9: e.target.value })}
                  />
                </div>
              </div>
              {editing && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.aktif}
                    onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                  />
                  <span>Layanan Aktif (tampil di pilihan reservasi, walk-in, dan RME)</span>
                </label>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={submitting}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan Layanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default KelolaLayananView;
