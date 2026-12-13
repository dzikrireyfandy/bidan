import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../../api/client';
import { pesanErrorApi } from '../../../api/errors';
import { NotifyFn, mapPasienRow } from '../helpers';
import { TambahPasienModal, type PasienInitialData } from './TambahPasienModal';
import { Pagination } from '../../common/Pagination';

interface DataPasienViewProps {
  notify: NotifyFn;
}

export const DataPasienView: React.FC<DataPasienViewProps> = ({ notify }) => {
  const [patients, setPatients] = useState<Array<any>>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(10);
  const [total, setTotal] = useState<number>(0);
  const [lastPage, setLastPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [sortBy, setSortBy] = useState<'nama' | 'no_rm' | 'tgl_lahir' | 'created_at'>('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingPasien, setEditingPasien] = useState<PasienInitialData | null>(null);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiClient.post('/pasien/identitas/list', {
        page,
        limit: perPage,
        search: searchTerm.trim() || undefined,
        sort_by: sortBy,
        sort_dir: sortDir
      });
      const rows = Array.isArray(res.data?.data) ? res.data.data.map(mapPasienRow) : [];
      const meta = res.data?.meta;
      setPatients(rows);
      setTotal(Number(meta?.total ?? rows.length));
      const nextLast = Math.max(1, Number(meta?.last_page ?? meta?.total_pages ?? 1));
      setLastPage(nextLast);
      if (page > nextLast) {
        setPage(nextLast);
      }
    } catch (err) {
      setErrorMsg(pesanErrorApi(err, 'Gagal memuat data pasien.'));
      setPatients([]);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, searchTerm, sortBy, sortDir]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchPatients();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchPatients]);

  return (
    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Daftar Pasien Terdaftar</h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>Total {total.toLocaleString('id-ID')} pasien tercatat</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            className="dash-input"
            placeholder="Cari nama, NIK, No. RM, alamat..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            style={{ width: '230px' }}
          />
          <select
            className="dash-select"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(':') as [typeof sortBy, typeof sortDir];
              setSortBy(sb);
              setSortDir(sd);
              setPage(1);
            }}
            style={{ width: 'auto', minWidth: '150px' }}
          >
            <option value="nama:asc">Nama (A-Z)</option>
            <option value="nama:desc">Nama (Z-A)</option>
            <option value="no_rm:asc">No. RM (Naik)</option>
            <option value="created_at:desc">Terbaru</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setEditingPasien(null);
              setShowModal(true);
            }}
            className="btn btn-primary"
            style={{ fontSize: '0.8125rem', padding: '0.55rem 0.95rem' }}
          >
            Pasien Baru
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
              <th>No. RM</th>
              <th>NIK</th>
              <th>Nama Lengkap</th>
              <th>JK</th>
              <th>Tgl Lahir</th>
              <th>Telepon</th>
              <th>Alamat</th>
              <th style={{ textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b' }}>
                  Memuat data pasien...
                </td>
              </tr>
            ) : patients.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b' }}>
                  Belum ada data pasien yang sesuai.
                </td>
              </tr>
            ) : (
              patients.map((p, idx) => (
                <tr key={p.pasien_id || idx}>
                  <td style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    {p.no_rm || `RM-${String((page - 1) * perPage + idx + 1).padStart(4, '0')}`}
                  </td>
                  <td style={{ fontFamily: 'monospace' }}>{p.nik}</td>
                  <td style={{ fontWeight: 600 }}>{p.nama}</td>
                  <td>{p.jenis_kelamin === 'L' ? 'L' : 'P'}</td>
                  <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                    {p.tgl_lahir ? new Date(p.tgl_lahir).toLocaleDateString('id-ID') : '-'}
                  </td>
                  <td style={{ color: '#475569' }}>{p.no_telepon || '-'}</td>
                  <td style={{ color: '#64748b', maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.alamat || ''}>
                    {p.alamat || '-'}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem' }}
                      onClick={() => {
                        setEditingPasien(p);
                        setShowModal(true);
                      }}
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

      <TambahPasienModal
        open={showModal}
        initialData={editingPasien}
        onClose={() => {
          setShowModal(false);
          setEditingPasien(null);
        }}
        onSaved={() => {
          void fetchPatients();
        }}
        notify={notify}
      />
    </div>
  );
};

export default DataPasienView;
