import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../api/client';

interface ReservasiRow {
  reservasi_id: string;
  pasien_id: string;
  nik: string;
  nama: string;
  tangal: string;
  sesi: string;
  nomor: string;
  layanan: string;
  status: string;
}

const PAGE_SIZE = 5;

const formatTanggal = (tanggal: string) => {
  if (!tanggal) return '-';
  return new Date(`${tanggal}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

const statusStyle = (status: string) => {
  switch (status) {
    case 'SELESAI':
      return { background: '#dcfce7', color: '#166534' };
    case 'BATAL':
      return { background: '#fee2e2', color: '#991b1b' };
    case 'DIPANGGIL':
      return { background: '#dbeafe', color: '#1e40af' };
    case 'DILAYANI':
      return { background: '#ede9fe', color: '#5b21b6' };
    case 'TIDAK_HADIR':
      return { background: '#f1f5f9', color: '#475569' };
    default:
      return { background: '#fef3c7', color: '#92400e' };
  };
};

export const PatientReservationHistoryView: React.FC = () => {
  const [rows, setRows] = useState<ReservasiRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  // BACA IDENTITAS PASIEN Dari localStorage SETELAH LOGIN
  const loggedInPasienId = (localStorage.getItem('bidan_user_pasien_id') || '').trim();
  const loggedInNik = (localStorage.getItem('bidan_user_nik') || '').trim();
  const loggedInNama = (
    localStorage.getItem('bidan_user_nama') ||
    localStorage.getItem('bidan_pasien_nama') ||
    ''
  ).toLowerCase().trim();

  useEffect(() => {
    // Langkah 1: Coba filter server-side dengan pasien_id dulu
    const fetchBody = loggedInPasienId
      ? { limit: 200, pasien_id: loggedInPasienId }
      : { limit: 200 };

    apiClient
      .post('/reservasi/list', fetchBody)
      .then((res: any) => {
        const allData = res?.data || [];

        // Filter di klien berdasarkan identitas pasien
        const milikPasien = allData.filter((r: any) => {
          const rPasienId = String(r.pasien_id || '').trim();
          const rNik = String(r.nik_pasien || r.nik || '').trim();
          const rNama = (String(r.nama_pasien || '').toLowerCase() || '').trim();

          // Prioritas: pasien_id > NIK > nama
          if (loggedInPasienId && rPasienId === loggedInPasienId) return true;
          if (loggedInNik && rNik === loggedInNik) return true;
          return Boolean(loggedInNama && rNama.includes(loggedInNama));
        });

        setRows(milikPasien);
      })
      .catch((err) => {
        console.error('Gagal mengambil riwayat reservasi:', err);
        setRows([]);
      })
      .finally(() => setLoading(false));
  }, [loggedInPasienId, loggedInNik, loggedInNama]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [rows, safePage]
  );

  const goToPage = (next: number) => setPage(Math.min(Math.max(1, next), totalPages));

  return (
    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '1.15rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Riwayat Reservasi Saya</h3>
      </div>

      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Sesi</th>
              <th>No. Antrean</th>
              <th>Layanan</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: '2.25rem', textAlign: 'center', color: '#64748b' }}>
                  Memuat riwayat reservasi...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '2.25rem', textAlign: 'center', color: '#64748b' }}>
                  Belum ada riwayat reservasi.
                </td>
              </tr>
            ) : (
              pageRows.map((r: ReservasiRow) => (
                <tr key={r.reservasi_id || `${r.tangal}-${r.nomor}`}>
                  <td style={{ fontWeight: 600 }}>{formatTanggal(r.tangal)}</td>
                  <td>{r.sesi}</td>
                  <td>{r.nomor}</td>
                  <td>{r.layanan}</td>
                  <td>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.55rem',
                        borderRadius: '9999px',
                        ...statusStyle(r.status)
                      }}
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.9rem 1.25rem', borderTop: '1px solid #e2e8f0' }}>
        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
          {rows.length === 0
            ? '0 reservasi'
            : `Menampilkan ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, rows.length)} dari ${rows.length} reservasi`}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
            onClick={() => goToPage(safePage - 1)}
            disabled={safePage <= 1}
          >
            Sebelumnya
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((nomor) => (
            <button
              key={nomor}
              type="button"
              onClick={() => goToPage(nomor)}
              style={{
                minWidth: '32px',
                padding: '0.35rem 0.5rem',
                borderRadius: '7px',
                border: nomor === safePage ? '1px solid var(--color-primary)' : '1px solid #cbd5e1',
                background: nomor === safePage ? 'var(--color-primary)' : '#ffffff',
                color: nomor === safePage ? '#ffffff' : '#334155',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {nomor}
            </button>
          ))}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
            onClick={() => goToPage(safePage + 1)}
            disabled={safePage >= totalPages}
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
};

export default PatientReservationHistoryView;
