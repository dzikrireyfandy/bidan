import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../../api/client';
import { pesanErrorApi } from '../../../api/errors';
import { formatSesiJam, formatSesiTanggal, mapReservasiRows, NotifyFn } from '../helpers';
import { Pagination } from '../../common/Pagination';

type QueueStatusFilter = 'SEMUA' | 'MENUNGGU' | 'DIPANGGIL' | 'SELESAI' | 'BATAL';

interface AntreanViewProps {
  notify: NotifyFn;
  onNavigatePendaftaran: () => void;
}

export const AntreanView: React.FC<AntreanViewProps> = ({ notify, onNavigatePendaftaran }) => {
  const [queueList, setQueueList] = useState<any[]>([]);
  const [sesiList, setSesiList] = useState<any[]>([]);
  const [layananList, setLayananList] = useState<Array<{ layanan_id: string; nama: string }>>([]);
  const [queueStatusFilter, setQueueStatusFilter] = useState<QueueStatusFilter>('SEMUA');
  const [queueSearch, setQueueSearch] = useState<string>('');
  const [queueDateFilter, setQueueDateFilter] = useState<string>('');
  const [queueLayananFilter, setQueueLayananFilter] = useState<string>('SEMUA');
  const [activeQueueNum, setActiveQueueNum] = useState<string>('-');
  const [callAlert, setCallAlert] = useState<string | null>(null);
  const [antreanPage, setAntreanPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(10);
  const [total, setTotal] = useState<number>(0);
  const [lastPage, setLastPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelAlasan, setCancelAlasan] = useState<string>('');
  const [cancelSaving, setCancelSaving] = useState<boolean>(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<any | null>(null);
  const [rescheduleJadwalId, setRescheduleJadwalId] = useState<string>('');
  const [rescheduleAlasan, setRescheduleAlasan] = useState<string>('');
  const [rescheduleError, setRescheduleError] = useState<string>('');
  const [rescheduleSaving, setRescheduleSaving] = useState<boolean>(false);

  const refreshQueue = useCallback(async () => {
    setLoading(true);
    try {
      const body: Record<string, unknown> = {
        page: antreanPage,
        limit: perPage
      };
      if (queueDateFilter) body.tanggal = queueDateFilter;
      if (queueStatusFilter !== 'SEMUA') body.status = queueStatusFilter;
      if (queueLayananFilter !== 'SEMUA') body.layanan_id = queueLayananFilter;
      if (queueSearch.trim()) body.search = queueSearch.trim();

      const res = await apiClient.post('/reservasi/list', body);
      const rows: any[] = Array.isArray(res.data?.data) ? res.data.data : [];
      const meta = res.data?.meta;
      setQueueList(mapReservasiRows(rows));
      setTotal(Number(meta?.total ?? rows.length));
      const nextLast = Math.max(1, Number(meta?.last_page ?? meta?.total_pages ?? 1));
      setLastPage(nextLast);
      if (antreanPage > nextLast) setAntreanPage(nextLast);
    } catch {
      // Pertahankan daftar antrean sebelumnya bila jaringan gagal sesaat
    } finally {
      setLoading(false);
    }
  }, [antreanPage, perPage, queueDateFilter, queueStatusFilter, queueLayananFilter, queueSearch]);

  const refreshSesi = () => {
    apiClient
      .post('/public/sesi/list', {})
      .then((res) => {
        if (res.data?.data && Array.isArray(res.data.data)) setSesiList(res.data.data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshSesi();
    apiClient
      .post('/layanan/list', { limit: 100 })
      .then((res) => {
        if (Array.isArray(res.data?.data)) setLayananList(res.data.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void refreshQueue();
    }, 200);
    return () => clearTimeout(t);
  }, [refreshQueue]);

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

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget?.reservasi_id) return;
    setCancelSaving(true);
    try {
      await apiClient.patch(`/reservasi/${cancelTarget.reservasi_id}/batal`, {
        alasan: cancelAlasan.trim() || 'Dibatalkan oleh admin/loket'
      });
      notify(`Antrean ${cancelTarget.no} (${cancelTarget.nama}) berhasil dibatalkan dan kuota sesi dikembalikan.`, 'success');
      setCancelTarget(null);
      setCancelAlasan('');
      await refreshQueue();
      refreshSesi();
    } catch (err) {
      notify(pesanErrorApi(err, 'Gagal membatalkan antrean.'), 'error');
    } finally {
      setCancelSaving(false);
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget?.reservasi_id) return;
    setRescheduleError('');
    if (!rescheduleJadwalId) {
      const msg = 'Pilih tanggal dan sesi praktik tujuan terlebih dahulu.';
      setRescheduleError(msg);
      return;
    }
    setRescheduleSaving(true);
    try {
      await apiClient.patch(`/reservasi/${rescheduleTarget.reservasi_id}/jadwal`, {
        jadwal_id: rescheduleJadwalId,
        alasan: rescheduleAlasan.trim() || 'Dijadwalkan ulang oleh admin/loket'
      });
      notify(`Antrean ${rescheduleTarget.nama} berhasil dijadwalkan ulang.`, 'success');
      setRescheduleTarget(null);
      setRescheduleJadwalId('');
      setRescheduleAlasan('');
      setRescheduleError('');
      await refreshQueue();
      refreshSesi();
    } catch (err) {
      const msg = pesanErrorApi(err, 'Gagal menjadwalkan ulang antrean.');
      setRescheduleError(msg);
      notify(msg, 'error');
    } finally {
      setRescheduleSaving(false);
    }
  };

  const computedTotalPages = lastPage;
  const safePage = Math.min(antreanPage, computedTotalPages);
  const pagedQueueList = queueList;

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
                {[
                  { key: 'SEMUA', label: 'Semua' },
                  { key: 'MENUNGGU', label: 'Menunggu' },
                  { key: 'DIPANGGIL', label: 'Dipanggil' },
                  { key: 'SELESAI', label: 'Selesai' },
                  { key: 'BATAL', label: 'Dibatalkan' }
                ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`btn ${queueStatusFilter === tab.key ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem', borderRadius: '7px' }}
                  onClick={() => setQueueStatusFilter(tab.key as QueueStatusFilter)}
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
                style={{ width: '170px', padding: '0.38rem 2.25rem 0.38rem 0.65rem', fontSize: '0.78rem' }}
              >
                <option value="SEMUA">Semua Layanan</option>
                {layananList.map((l) => (
                  <option key={l.layanan_id} value={l.layanan_id}>{l.nama}</option>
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
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2.25rem', color: '#6b7280' }}>
                      Memuat daftar antrean...
                    </td>
                  </tr>
                ) : pagedQueueList.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '2.25rem', textAlign: 'center', color: '#6b7280' }}>
                      Tidak ada data antrean pada filter ini.
                    </td>
                  </tr>
                ) : (
                  pagedQueueList.map((q, idx) => (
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
                            border: `1px solid ${
                              q.status === 'SELESAI'
                                ? '#a7f3d0'
                                : q.status === 'DIPANGGIL'
                                ? '#fde68a'
                                : q.status === 'BATAL'
                                ? '#fecaca'
                                : '#e5e7eb'
                            }`,
                            background:
                              q.status === 'SELESAI'
                                ? '#ecfdf5'
                                : q.status === 'DIPANGGIL'
                                ? '#fffbeb'
                                : q.status === 'BATAL'
                                ? '#fef2f2'
                                : '#f9fafb',
                            color:
                              q.status === 'SELESAI'
                                ? '#065f46'
                                : q.status === 'DIPANGGIL'
                                ? '#92400e'
                                : q.status === 'BATAL'
                                ? '#991b1b'
                                : '#4b5563'
                          }}
                        >
                          {q.status === 'BATAL' ? 'Dibatalkan' : q.status}
                        </span>
                        {q.status === 'BATAL' && q.alasan_batal && (
                          <div style={{ fontSize: '0.68rem', color: '#6b7280', marginTop: '0.2rem' }}>
                            {q.alasan_batal}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {q.status !== 'SELESAI' && q.status !== 'BATAL' ? (
                          <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              onClick={() => handleCallQueue(q.reservasi_id, q.no, q.nama)}
                              className="btn btn-secondary"
                              style={{ padding: '0.28rem 0.6rem', fontSize: '0.73rem', borderRadius: '6px' }}
                            >
                              Panggil
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFinishQueue(q.reservasi_id, q.no)}
                              className="btn btn-secondary"
                              style={{ padding: '0.28rem 0.6rem', fontSize: '0.73rem', borderRadius: '6px', color: '#065f46', background: '#ecfdf5', borderColor: '#a7f3d0' }}
                            >
                              Selesai
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTarget(q);
                                setRescheduleJadwalId('');
                                setRescheduleAlasan('');
                                setRescheduleError('');
                              }}
                              className="btn btn-secondary"
                              style={{ padding: '0.28rem 0.6rem', fontSize: '0.73rem', borderRadius: '6px', color: '#1e40af', background: '#eff6ff', borderColor: '#bfdbfe' }}
                            >
                              Jadwalkan Ulang
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCancelTarget(q);
                                setCancelAlasan('');
                              }}
                              className="btn btn-secondary"
                              style={{ padding: '0.28rem 0.6rem', fontSize: '0.73rem', borderRadius: '6px', color: '#991b1b', background: '#fef2f2', borderColor: '#fecaca' }}
                            >
                              Batalkan Antrean
                            </button>
                          </div>
                        ) : q.status === 'SELESAI' ? (
                          <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                            Selesai
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 600 }}>
                            Dibatalkan
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={safePage}
            totalPages={computedTotalPages}
            perPage={perPage}
            total={total}
            onPageChange={setAntreanPage}
            onPerPageChange={(nextLimit) => {
              setPerPage(nextLimit);
              setAntreanPage(1);
            }}
          />
        </div>
      </div>
      {/* Modal Konfirmasi Pembatalan Antrean */}
      {cancelTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="dash-card" style={{ maxWidth: '460px', width: '100%' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              Konfirmasi Batalkan Antrean
            </h3>
            <p style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '0.9rem', lineHeight: 1.5 }}>
              Anda akan membatalkan antrean <strong>{cancelTarget.no}</strong> atas nama{' '}
              <strong>{cancelTarget.nama}</strong> ({cancelTarget.sesi}). Kuota sesi akan otomatis dikembalikan.
            </p>
            <form onSubmit={handleConfirmCancel}>
              <div style={{ marginBottom: '1rem' }}>
                <label className="dash-label">Alasan Pembatalan (Opsional)</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  className="dash-textarea"
                  placeholder="Contoh: Pasien berhalangan hadir atau meminta penjadwalan ulang..."
                  value={cancelAlasan}
                  onChange={(e) => setCancelAlasan(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cancelSaving}
                  onClick={() => {
                    setCancelTarget(null);
                    setCancelAlasan('');
                  }}
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={cancelSaving}
                  style={{ background: '#dc2626', borderColor: '#dc2626' }}
                >
                  {cancelSaving ? 'Membatalkan...' : 'Ya, Batalkan Antrean'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Jadwalkan Ulang Antrean */}
      {rescheduleTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="dash-card" style={{ maxWidth: '500px', width: '100%' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.45rem' }}>
              Jadwalkan Ulang Antrean
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '0.9rem' }}>
              Pasien: <strong>{rescheduleTarget.nama}</strong> ({rescheduleTarget.no}) &bull; Jadwal saat ini:{' '}
              {rescheduleTarget.tanggal || '-'} ({rescheduleTarget.sesi})
            </p>
            {rescheduleError && (
              <div
                role="alert"
                style={{
                  marginBottom: '0.85rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '0.78rem',
                  fontWeight: 600
                }}
              >
                {rescheduleError}
              </div>
            )}
            <form onSubmit={handleConfirmReschedule}>
              <div style={{ marginBottom: '0.85rem' }}>
                <label className="dash-label">Pilih Tanggal &amp; Sesi Praktik Baru *</label>
                <select
                  required
                  className="dash-select"
                  value={rescheduleJadwalId}
                  onChange={(e) => {
                    setRescheduleError('');
                    setRescheduleJadwalId(e.target.value);
                  }}
                >
                  <option value="">-- Pilih Sesi Tujuan --</option>
                  {sesiList
                    .filter((s) => String(s.sesi_id || s.jadwal_id) !== String(rescheduleTarget.jadwal_id || ''))
                    .map((s) => {
                      const jId = String(s.sesi_id || s.jadwal_id || '');
                      const terisi = Number(s.kuota_terisi || 0);
                      const maks = Number(s.kuota_maks || 15);
                      const sisaKuota = Math.max(0, maks - terisi);
                      const jamMulai = formatSesiJam(s.jam_mulai, '08:00');
                      const jamSelesai = formatSesiJam(s.jam_selesai, '12:00');
                      return (
                        <option key={jId} value={jId} disabled={sisaKuota <= 0}>
                          {formatSesiTanggal(s.tanggal)} | {jamMulai} - {jamSelesai} WIB (Sisa kuota: {sisaKuota}/{maks})
                        </option>
                      );
                    })}
                </select>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label className="dash-label">Alasan Penjadwalan Ulang (Opsional)</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  className="dash-textarea"
                  placeholder="Contoh: Pasien mengajukan perpindahan hari kontrol..."
                  value={rescheduleAlasan}
                  onChange={(e) => setRescheduleAlasan(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={rescheduleSaving}
                  onClick={() => {
                    setRescheduleTarget(null);
                    setRescheduleJadwalId('');
                    setRescheduleAlasan('');
                    setRescheduleError('');
                  }}
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={rescheduleSaving}>
                  {rescheduleSaving ? 'Menyimpan...' : 'Simpan Jadwal Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default AntreanView;
