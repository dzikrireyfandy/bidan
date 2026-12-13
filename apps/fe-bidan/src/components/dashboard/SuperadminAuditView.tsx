import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { pesanErrorApi } from '../../api/errors';
import { AuditLogItem } from '../../api/types';
import { NotifyFn, formatAktivitasManusia } from './helpers';
import { Pagination } from '../common/Pagination';

interface SuperadminAuditViewProps {
  notify: NotifyFn;
}

export const SuperadminAuditView: React.FC<SuperadminAuditViewProps> = ({ notify }) => {
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [totalAkunPengguna, setTotalAkunPengguna] = useState<number>(0);
  const [auditPage, setAuditPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(25);
  const [totalLogs, setTotalLogs] = useState<number>(0);
  const [lastPage, setLastPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [auditFilter, setAuditFilter] = useState<string>('SEMUA');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'waktu' | 'aksi' | 'user_ref' | 'log_id'>('waktu');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogItem | null>(null);
  const [showDownloadConfirm, setShowDownloadConfirm] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiClient.post('/audit-logs/list', {
        page: auditPage,
        limit: perPage,
        aksi: auditFilter !== 'SEMUA' ? auditFilter : undefined,
        search: auditSearch.trim() || undefined,
        sort_by: sortBy,
        sort_dir: sortDir
      });
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      const mapped: AuditLogItem[] = raw.map((a: any, idx: number) => ({
        log_id: Number(a.log_id || idx + 1),
        waktu: a.waktu ? new Date(a.waktu).toLocaleString('id-ID') : '-',
        user_ref: String(a.user_ref || a.username || a.akun_id || 'Sistem'),
        peran: String(a.peran || 'STAF'),
        aksi: String(a.aksi || 'UPDATE'),
        tabel: String(a.tabel || '-'),
        id_baris: String(a.id_baris || '-'),
        ip_address: String(a.ip_address || '-'),
        nilai_lama: String(a.keterangan || '-'),
        nilai_baru: String(a.keterangan || '-')
      }));
      setAuditLogs(mapped);

      const meta = res.data?.meta;
      setTotalLogs(Number(meta?.total ?? mapped.length));
      const nextLast = Math.max(1, Number(meta?.last_page ?? meta?.total_pages ?? 1));
      setLastPage(nextLast);
      if (auditPage > nextLast) {
        setAuditPage(nextLast);
      }
      if (typeof meta?.total_pengguna === 'number') {
        setTotalAkunPengguna(meta.total_pengguna);
      }
    } catch (err) {
      setErrorMsg(pesanErrorApi(err, 'Gagal memuat log aktivitas.'));
      setAuditLogs([]);
    } finally {
      setLoading(false);
    }
  }, [auditPage, perPage, auditFilter, auditSearch, sortBy, sortDir]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAuditLogs();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchAuditLogs]);

  const handleDownloadCsv = async () => {
    setExportingCsv(true);
    try {
      const res = await apiClient.post(
        '/audit-logs/export',
        {
          aksi: auditFilter !== 'SEMUA' ? auditFilter : undefined,
          search: auditSearch.trim() || undefined,
          sort_by: sortBy,
          sort_dir: sortDir
        },
        { responseType: 'blob' }
      );
      const disp = String(res.headers?.['content-disposition'] || '');
      const match = disp.match(/filename="?([^"]+)"?/i);
      const filename = match?.[1] || `audit_log_bidan_ria_${new Date().toISOString().slice(0, 10)}.csv`;
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setShowDownloadConfirm(false);
      notify('File CSV log audit berhasil diunduh dari server.', 'success');
    } catch (err) {
      notify(pesanErrorApi(err, 'Gagal mengunduh file CSV log audit.'), 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
            Riwayat Aktivitas &amp; Audit Sistem
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowDownloadConfirm(true)}
          disabled={exportingCsv}
          className="btn btn-secondary"
          style={{ fontSize: '0.8125rem', padding: '0.55rem 0.95rem' }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>{exportingCsv ? 'Mengekspor...' : 'Ekspor CSV'}</span>
        </button>
      </div>

      <div className="dash-grid-3" style={{ marginBottom: '1.25rem' }}>
        <div className="dash-card">
          <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Total Aktivitas Sesuai Filter</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-primary-dark)', marginTop: '0.25rem' }}>
            {totalLogs.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="dash-card">
          <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Akun Pengguna Terdaftar</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>
            {totalAkunPengguna} Pengguna
          </div>
        </div>
        <div className="dash-card">
          <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Status Pencatatan</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>
            Aktif
          </div>
        </div>
      </div>

      <div className="dash-card" style={{ marginBottom: '1.25rem', padding: '1rem 1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {['SEMUA', 'LOGIN', 'INSERT', 'UPDATE', 'DELETE'].map((f) => (
            <button
              key={f}
              type="button"
              className={`btn ${auditFilter === f ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setAuditFilter(f);
                setAuditPage(1);
              }}
              style={{
                padding: '0.4rem 0.75rem',
                fontSize: '0.75rem',
                borderRadius: '7px'
              }}
            >
              {f}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="dash-select"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(':') as [typeof sortBy, typeof sortDir];
              setSortBy(sb);
              setSortDir(sd);
              setAuditPage(1);
            }}
            style={{ width: 'auto', minWidth: '155px' }}
          >
            <option value="waktu:desc">Terbaru</option>
            <option value="waktu:asc">Terlama</option>
            <option value="aksi:asc">Aksi (A-Z)</option>
            <option value="user_ref:asc">Pengguna (A-Z)</option>
          </select>
          <input
            type="text"
            className="dash-input"
            placeholder="Cari pengguna, aksi, atau IP..."
            value={auditSearch}
            onChange={(e) => {
              setAuditSearch(e.target.value);
              setAuditPage(1);
            }}
            style={{ width: '230px' }}
          />
        </div>
      </div>

      {errorMsg && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#b91c1c', fontSize: '0.82rem' }}>
          {errorMsg}
        </div>
      )}

      <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>No.</th>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Peran</th>
                <th>Keterangan</th>
                <th style={{ textAlign: 'right' }}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                    Memuat catatan aktivitas...
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                    Tidak ada catatan aktivitas yang sesuai filter.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.log_id}>
                    <td style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>#{log.log_id}</td>
                    <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{log.waktu}</td>
                    <td style={{ fontWeight: 600 }}>{log.user_ref}</td>
                    <td>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '9999px', background: '#f1f5f9', color: '#334155' }}>
                        {log.peran === 'DOKTER' ? 'BIDAN' : log.peran}
                      </span>
                    </td>
                    <td>{formatAktivitasManusia(log.aksi, log.tabel, log.user_ref, log.nilai_lama)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedAuditLog(log)}
                        className="btn btn-secondary"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.75rem' }}
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ borderTop: '1px solid #e2e8f0' }}>
          <Pagination
            currentPage={auditPage}
            totalPages={lastPage}
            perPage={perPage}
            total={totalLogs}
            onPageChange={setAuditPage}
            onPerPageChange={(nextLimit) => {
              setPerPage(nextLimit);
              setAuditPage(1);
            }}
          />
        </div>
      </div>

      {selectedAuditLog && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="dash-card" style={{ maxWidth: '600px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Detail Log #{selectedAuditLog.log_id}</h3>
              <button type="button" onClick={() => setSelectedAuditLog(null)} style={{ fontSize: '1.2rem', color: '#64748b' }}>&times;</button>
            </div>
            <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: '1rem', borderRadius: '8px', fontSize: '0.78rem', overflowX: 'auto', lineHeight: 1.5, marginBottom: '1rem' }}>
              {JSON.stringify(
                {
                  log_id: selectedAuditLog.log_id,
                  waktu: selectedAuditLog.waktu,
                  pengguna: selectedAuditLog.user_ref,
                  peran: selectedAuditLog.peran === 'DOKTER' ? 'BIDAN' : selectedAuditLog.peran,
                  aksi: selectedAuditLog.aksi,
                  target: selectedAuditLog.tabel,
                  id_baris: selectedAuditLog.id_baris,
                  ip_address: selectedAuditLog.ip_address,
                  keterangan: selectedAuditLog.nilai_baru
                },
                null,
                2
              )}
            </pre>
            <button type="button" onClick={() => setSelectedAuditLog(null)} className="btn btn-secondary" style={{ width: '100%' }}>
              Tutup
            </button>
          </div>
        </div>
      )}

      {showDownloadConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="dash-card" style={{ maxWidth: '460px', width: '100%' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.5rem' }}>Ekspor Log Audit (CSV)</h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1.25rem' }}>
              Unduh seluruh {totalLogs.toLocaleString('id-ID')} baris catatan aktivitas sesuai filter aktif dalam format CSV?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" onClick={() => setShowDownloadConfirm(false)} className="btn btn-secondary" disabled={exportingCsv}>
                Batal
              </button>
              <button type="button" onClick={handleDownloadCsv} className="btn btn-primary" disabled={exportingCsv}>
                {exportingCsv ? 'Mengunduh...' : 'Unduh CSV'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminAuditView;
