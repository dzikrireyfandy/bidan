import React, { useEffect, useState } from 'react';
import { apiClient } from '../../../api/client';
import { mapReservasiRows, NotifyFn } from '../helpers';
import { Pagination } from '../../common/Pagination';

type QueueStatusFilter = 'SEMUA' | 'MENUNGGU' | 'DIPANGGIL' | 'SELESAI';

interface AntreanViewProps {
  notify: NotifyFn;
  onNavigatePendaftaran: () => void;
}

export const AntreanView: React.FC<AntreanViewProps> = ({ notify, onNavigatePendaftaran }) => {
  const [queueList, setQueueList] = useState<any[]>([]);
  const [sesiList, setSesiList] = useState<any[]>([]);
  const [queueStatusFilter, setQueueStatusFilter] = useState<QueueStatusFilter>('SEMUA');
  const [queueSearch, setQueueSearch] = useState<string>('');
  const [queueDateFilter, setQueueDateFilter] = useState<string>('');
  const [queueLayananFilter, setQueueLayananFilter] = useState<string>('SEMUA');
  const [activeQueueNum, setActiveQueueNum] = useState<string>('-');
  const [callAlert, setCallAlert] = useState<string | null>(null);
  const [antreanPage, setAntreanPage] = useState<number>(1);
  const [antreanTotalPages, setAntreanTotalPages] = useState<number>(1);

  const refreshQueue = () => {
    apiClient
      .post('/reservasi/list', { limit: 10, page: antreanPage })
      .then((res) => {
        const data = res.data?.data;
        const meta = res.data?.meta;
        if (Array.isArray(data)) {
          setQueueList(mapReservasiRows(data));
        }
        if (meta) {
          setAntreanTotalPages(Number(meta.total_pages) || 1);
          if (antreanPage > Number(meta.total_pages || 1)) {
            setAntreanPage(1);
          }
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshQueue();
    apiClient
      .post('/public/sesi/list', {})
      .then((res) => {
        if (res.data?.data && Array.isArray(res.data.data)) setSesiList(res.data.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setAntreanPage(1);
  }, [queueStatusFilter, queueDateFilter, queueLayananFilter, queueSearch]);

  const handleCallQueue = async (reservasiId: string, nomor: string, nama: string) => {
    if (!reservasiId) {
      notify('ID antrean tidak ditemukan. Muat ulang daftar antrean.', 'error');
      return;
    }
    setActiveQueueNum(nomor);
    setCallAlert(`Memanggil antrean ${nomor} (${nama}) ke Ruang Periksa.`);
    setQueueList((prev) =>
      prev.map((q) => (q.reservasi_id === reservasiId ? { ...q, status: 'DIPANGGIL' } : q))
    );
    try {
      await apiClient.patch(`/reservasi/${reservasiId}/status`, { status: 'DIPANGGIL' });
    } catch {
      notify('Gagal memanggil antrean.', 'error');
      refreshQueue();
    }
    setTimeout(() => setCallAlert(null), 4000);
  };

  const handleFinishQueue = async (reservasiId: string, nomor: string) => {
    if (!reservasiId) {
      notify('ID antrean tidak ditemukan. Muat ulang daftar antrean.', 'error');
      return;
    }
    setQueueList((prev) =>
      prev.map((q) => (q.reservasi_id === reservasiId ? { ...q, status: 'SELESAI' } : q))
    );
    try {
      await apiClient.patch(`/reservasi/${reservasiId}/status`, { status: 'SELESAI' });
      notify(`Kunjungan antrean ${nomor} selesai. Tagihan otomatis tersedia di menu Kasir.`, 'success');
    } catch {
      notify('Gagal memperbarui status antrean.', 'error');
      refreshQueue();
    }
  };

  const queueLayananOptions = Array.from(
    new Set(queueList.map((q) => String(q.layanan || '').trim()).filter(Boolean))
  ).sort();

  const filteredQueueList = queueList.filter((q) => {
    if (queueStatusFilter !== 'SEMUA' && q.status !== queueStatusFilter) return false;
    if (queueDateFilter && String(q.tanggal || '').slice(0, 10) !== queueDateFilter) return false;
    if (queueLayananFilter !== 'SEMUA' && String(q.layanan || '').trim() !== queueLayananFilter) return false;
    if (queueSearch.trim()) {
      const s = queueSearch.toLowerCase().trim();
      return (
        String(q.no || '').toLowerCase().includes(s) ||
        String(q.nama || '').toLowerCase().includes(s) ||
        String(q.layanan || '').toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <>
      {callAlert && (
        <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '0.85rem 1.15rem', borderRadius: '10px', marginBottom: '1.25rem', fontWeight: 600, fontSize: '0.875rem' }}>
          {callAlert}
        </div>
      )}

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>Antrean Ruang Periksa</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <div className="dash-metric-strip">
              <span>
                <span style={{ color: '#6b7280' }}>Dilayani:</span>{' '}
                <strong style={{ color: '#b45309' }}>{activeQueueNum}</strong>
              </span>
              <span className="dash-metric-divider" />
              <span>
                <span style={{ color: '#6b7280' }}>Menunggu:</span>{' '}
                <strong style={{ color: '#111827' }}>
                  {queueList.filter((q) => q.status === 'MENUNGGU').length} Pasien
                </strong>
              </span>
              {sesiList[0] && (
                <>
                  <span className="dash-metric-divider" />
                  <span>
                    <span style={{ color: '#6b7280' }}>Kuota Sesi:</span>{' '}
                    <strong style={{ color: '#047857' }}>
                      {Number(sesiList[0].kuota_terisi) || 0}/{Number(sesiList[0].kuota_maks) || 15}
                    </strong>
                  </span>
                </>
              )}
            </div>

            {(() => {
              const nextPatient = queueList.find((q) => q.status === 'MENUNGGU');
              return nextPatient ? (
                <button
                  type="button"
                  onClick={() => handleCallQueue(nextPatient.reservasi_id, nextPatient.no, nextPatient.nama)}
                  className="btn btn-primary"
                  style={{ fontSize: '0.78rem', padding: '0.52rem 0.9rem', borderRadius: '8px' }}
                >
                  Panggil Berikutnya ({nextPatient.no})
                </button>
              ) : null;
            })()}
          </div>
        </div>

        <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              {(
                [
                  { key: 'SEMUA', label: `Semua (${queueList.length})` },
                  { key: 'MENUNGGU', label: `Menunggu (${queueList.filter((q) => q.status === 'MENUNGGU').length})` },
                  { key: 'DIPANGGIL', label: `Dipanggil (${queueList.filter((q) => q.status === 'DIPANGGIL').length})` },
                  { key: 'SELESAI', label: `Selesai (${queueList.filter((q) => q.status === 'SELESAI').length})` }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`btn ${queueStatusFilter === tab.key ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem', borderRadius: '7px' }}
                  onClick={() => setQueueStatusFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <input
                type="date"
                className="dash-input"
                value={queueDateFilter}
                onChange={(e) => setQueueDateFilter(e.target.value)}
                style={{ width: '150px', padding: '0.38rem 0.65rem', fontSize: '0.78rem' }}
              />
              <select
                className="dash-input"
                value={queueLayananFilter}
                onChange={(e) => setQueueLayananFilter(e.target.value)}
                style={{ width: '170px', padding: '0.38rem 0.65rem', fontSize: '0.78rem' }}
              >
                <option value="SEMUA">Semua Layanan</option>
                {queueLayananOptions.map((layanan) => (
                  <option key={layanan} value={layanan}>{layanan}</option>
                ))}
              </select>
              <input
                type="text"
                className="dash-input"
                placeholder="Cari no. antrean / nama..."
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                style={{ width: '210px', padding: '0.38rem 0.65rem', fontSize: '0.78rem' }}
              />
              <button
                type="button"
                onClick={onNavigatePendaftaran}
                className="btn btn-secondary"
                style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem', borderRadius: '7px' }}
              >
                Walk-In Loket
              </button>
            </div>
          </div>

          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>No. Antrean</th>
                  <th>Tanggal</th>
                  <th>Pasien</th>
                  <th>Layanan</th>
                  <th>Jam Sesi</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredQueueList.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '2.25rem', textAlign: 'center', color: '#6b7280' }}>
                      Tidak ada data antrean pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredQueueList.map((q, idx) => (
                    <tr key={q.reservasi_id || `${q.tanggal}-${q.no}-${idx}`} style={{ background: q.status === 'DIPANGGIL' ? '#faf5fe' : 'transparent' }}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary-dark)' }}>{q.no}</td>
                      <td style={{ whiteSpace: 'nowrap', color: '#6b7280' }}>
                        {q.tanggal ? new Date(q.tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Hari Ini'}
                      </td>
                      <td style={{ fontWeight: 600, color: '#111827' }}>{q.nama}</td>
                      <td style={{ color: '#4b5563' }}>{q.layanan}</td>
                      <td style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{q.sesi}</td>
                      <td>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            padding: '0.18rem 0.5rem',
                            borderRadius: '5px',
                            border: `1px solid ${q.status === 'SELESAI' ? '#a7f3d0' : q.status === 'DIPANGGIL' ? '#fde68a' : '#e5e7eb'}`,
                            background: q.status === 'SELESAI' ? '#ecfdf5' : q.status === 'DIPANGGIL' ? '#fffbeb' : '#f9fafb',
                            color: q.status === 'SELESAI' ? '#065f46' : q.status === 'DIPANGGIL' ? '#92400e' : '#4b5563'
                          }}
                        >
                          {q.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {q.status !== 'SELESAI' ? (
                          <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              onClick={() => handleCallQueue(q.reservasi_id, q.no, q.nama)}
                              className="btn btn-secondary"
                              style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem', borderRadius: '6px' }}
                            >
                              Panggil
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFinishQueue(q.reservasi_id, q.no)}
                              className="btn btn-secondary"
                              style={{ padding: '0.28rem 0.65rem', fontSize: '0.75rem', borderRadius: '6px', color: '#065f46', background: '#ecfdf5', borderColor: '#a7f3d0' }}
                            >
                              Selesai
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                            Selesai
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {antreanTotalPages > 1 && (
            <Pagination
              currentPage={antreanPage}
              totalPages={antreanTotalPages}
              onPageChange={setAntreanPage}
            />
          )}
        </div>
      </div>
    </>
  );
};

export default AntreanView;
