import React, { useEffect, useState } from 'react';
import { apiClient } from '../../../api/client';
import { pesanErrorApi } from '../../../api/errors';
import { mapRmeRow, RmeSavedRow } from '../helpers';

interface RmeRiwayatViewProps {
  onStartKoreksi: (item: RmeSavedRow) => void;
  refreshToken?: number;
}

interface RmeDetailData {
  pemeriksaan_id: string;
  kunjungan_id: string;
  no_dokumen: string | null;
  status_kelengkapan: 'LENGKAP' | 'BELUM_LENGKAP' | string;
  waktu_pemeriksaan: string | null;
  pasien: {
    pasien_id: string;
    no_rm: string;
    nik: string;
    nama: string;
    jenis_kelamin: string | null;
    tgl_lahir: string | null;
    no_telepon: string | null;
    alamat: string | null;
    jenis_pembayaran: string | null;
  };
  tenaga_medis: {
    dokter_id: string | null;
    nama: string;
    no_str: string | null;
  };
  tanda_vital: {
    tekanan_darah: string;
    nadi: number | null;
    respirasi: number | null;
    berat_badan: number | null;
    tinggi_badan: number | null;
    djj: number | null;
    tfu: number | null;
    hpht: string | null;
  };
  pemeriksaan: {
    subjektif: string | null;
    objektif: string | null;
    asesmen: string | null;
    rencana: string | null;
    kode_diagnosa: string | null;
    sudah_dikoreksi: boolean;
  };
  diagnosa_list: Array<{ nama_diagnosa: string; kode_icd?: string | null; jenis?: string | null }>;
  tindakan_list: Array<{ nama_tindakan: string; kode?: string | null; biaya?: number; keterangan?: string | null }>;
  resep_list: Array<{
    nama_obat: string;
    kode_obat?: string | null;
    satuan?: string | null;
    jumlah: number;
    dosis?: string | null;
    frekuensi?: string | null;
    durasi_hari?: number | null;
    catatan?: string | null;
  }>;
  catatan_list: Array<{ isi: string; jenis_catatan?: string | null; dibuat_pada?: string | null; penulis?: string | null }>;
}

export const RmeRiwayatView: React.FC<RmeRiwayatViewProps> = ({ onStartKoreksi, refreshToken = 0 }) => {
  const [rmeSavedList, setRmeSavedList] = useState<RmeSavedRow[]>([]);
  const [rmeSearchTerm, setRmeSearchTerm] = useState<string>('');
  const [rmeCurrentPage, setRmeCurrentPage] = useState<number>(1);
  const [selectedRow, setSelectedRow] = useState<RmeSavedRow | null>(null);
  const [detailData, setDetailData] = useState<RmeDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string>('');
  const [listLoading, setListLoading] = useState<boolean>(true);
  const [listError, setListError] = useState<string>('');
  const [listReloadKey, setListReloadKey] = useState<number>(0);

  useEffect(() => {
    let active = true;
    setListLoading(true);
    setListError('');
    apiClient
      .post('/klinis/rme/list', { limit: 100 })
      .then((res) => {
        if (!active) return;
        if (res.data?.data && Array.isArray(res.data.data)) {
          setRmeSavedList(res.data.data.map((item: any) => mapRmeRow(item)));
        } else {
          setRmeSavedList([]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setListError(pesanErrorApi(err, 'Gagal memuat riwayat pemeriksaan RME.'));
        setRmeSavedList([]);
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshToken, listReloadKey]);

  const handleOpenDetail = async (item: RmeSavedRow) => {
    const targetId = item.pemeriksaan_id || item.kunjungan_id;
    setSelectedRow(item);
    setDetailData(null);
    setDetailError('');

    if (!targetId) {
      setDetailError('ID pemeriksaan tidak tersedia untuk catatan RME ini.');
      return;
    }

    setDetailLoading(true);
    try {
      const res = await apiClient.post(`/klinis/rme/${encodeURIComponent(targetId)}/detail`, {});
      if (res.data?.data) {
        setDetailData(res.data.data as RmeDetailData);
      } else {
        setDetailError('Data rincian RME tidak ditemukan di server.');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.response?.data?.message || 'Gagal memuat rincian RME dari server.';
      setDetailError(msg);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedRow(null);
    setDetailData(null);
    setDetailError('');
  };

  const filteredRme = rmeSavedList.filter((item) => {
    if (!rmeSearchTerm.trim()) return true;
    const q = rmeSearchTerm.toLowerCase();
    return (
      item.id.toLowerCase().includes(q) ||
      item.pasien_nama.toLowerCase().includes(q) ||
      item.nik.toLowerCase().includes(q) ||
      item.diagnosa.toLowerCase().includes(q) ||
      item.tindakan.toLowerCase().includes(q)
    );
  });
  const rmeTotalPages = Math.max(1, Math.ceil(filteredRme.length / 10));
  const pagedRme = filteredRme.slice((rmeCurrentPage - 1) * 10, rmeCurrentPage * 10);

  return (
    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Riwayat Pemeriksaan RME</h3>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', minWidth: '260px' }}>
          <input
            type="text"
            className="dash-input"
            placeholder="Cari nama, NIK, diagnosa..."
            value={rmeSearchTerm}
            onChange={(e) => { setRmeSearchTerm(e.target.value); setRmeCurrentPage(1); }}
          />
        </div>
      </div>

      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th>No. Dokumen</th>
              <th>Waktu</th>
              <th>Nama Pasien</th>
              <th>NIK</th>
              <th>Tanda Vital</th>
              <th>Diagnosa</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {listLoading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b' }}>
                  Memuat riwayat pemeriksaan...
                </td>
              </tr>
            ) : listError ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#b91c1c' }}>
                  <div style={{ marginBottom: '0.75rem' }}>{listError}</div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '0.35rem 0.8rem', fontSize: '0.78rem' }}
                    onClick={() => setListReloadKey((key) => key + 1)}
                  >
                    Coba lagi
                  </button>
                </td>
              </tr>
            ) : pagedRme.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2.25rem', color: '#64748b' }}>
                  Belum ada riwayat pemeriksaan tercatat.
                </td>
              </tr>
            ) : (
              pagedRme.map((item) => {
                const isLengkap = item.status_kelengkapan !== 'BELUM_LENGKAP';
                return (
                  <tr key={item.pemeriksaan_id || item.id}>
                    <td style={{ fontWeight: 700, color: 'var(--color-primary-dark)', whiteSpace: 'nowrap' }}>{item.id}</td>
                    <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{item.waktu}</td>
                    <td style={{ fontWeight: 600 }}>{item.pasien_nama}</td>
                    <td style={{ fontFamily: 'monospace' }}>{item.nik}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                      TD: <strong>{item.tekanan_darah}</strong>
                      {item.djj && item.djj !== '-' ? ` | DJJ: ${item.djj}` : ''}
                    </td>
                    <td style={{ fontWeight: 600 }}>{item.diagnosa}</td>
                    <td>
                      <span
                        className={`dash-badge ${isLengkap ? 'dash-badge-success' : 'dash-badge-warning'}`}
                        style={{ fontSize: '0.7rem' }}
                      >
                        {isLengkap ? 'Lengkap' : 'Belum Lengkap'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '0.26rem 0.65rem', fontSize: '0.73rem' }}
                          onClick={() => handleOpenDetail(item)}
                        >
                          Lihat Rincian
                        </button>
                        {item.sudah_dikoreksi ? (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b' }}>Telah Dikoreksi</span>
                        ) : item.kunjungan_id ? (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '0.26rem 0.6rem', fontSize: '0.73rem' }}
                            onClick={() => onStartKoreksi(item)}
                          >
                            Buat Koreksi
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1.25rem', borderTop: '1px solid #e2e8f0', fontSize: '0.8rem', color: '#64748b', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span>
          Halaman {rmeCurrentPage} dari {rmeTotalPages} ({filteredRme.length} catatan)
        </span>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            disabled={rmeCurrentPage <= 1}
            onClick={() => setRmeCurrentPage((p) => Math.max(1, p - 1))}
            className="btn btn-secondary"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={rmeCurrentPage >= rmeTotalPages}
            onClick={() => setRmeCurrentPage((p) => Math.min(rmeTotalPages, p + 1))}
            className="btn btn-secondary"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
          >
            Selanjutnya
          </button>
        </div>
      </div>

      {selectedRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rincian Rekam Medis Elektronik"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '1rem',
              width: '100%',
              maxWidth: '760px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.3)',
              border: '1px solid #e2e8f0'
            }}
          >
            <div style={{ padding: '1.15rem 1.4rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Rincian Rekam Medis Elektronik (RME)
                </h3>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                  No. Dokumen: <strong>{detailData?.no_dokumen || selectedRow.id}</strong>
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {detailData && (
                  <span
                    className={`dash-badge ${detailData.status_kelengkapan === 'LENGKAP' ? 'dash-badge-success' : 'dash-badge-warning'}`}
                  >
                    {detailData.status_kelengkapan === 'LENGKAP' ? 'RME Lengkap' : 'RME Belum Lengkap'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="btn btn-secondary"
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                >
                  Tutup
                </button>
              </div>
            </div>

            <div style={{ padding: '1.25rem 1.4rem' }}>
              {detailLoading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.9rem' }}>
                  Memuat rincian rekam medis dari database...
                </div>
              ) : detailError ? (
                <div style={{ padding: '1rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.75rem', color: '#b91c1c', fontSize: '0.85rem' }}>
                  {detailError}
                </div>
              ) : detailData ? (
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {/* Identitas Pasien & Tenaga Medis */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.9rem' }}>
                    <div style={{ padding: '0.9rem', background: '#f8fafc', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                        Identitas Pasien
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#0f172a', display: 'grid', gap: '0.25rem' }}>
                        <div><strong>Nama:</strong> {detailData.pasien.nama}</div>
                        <div><strong>NIK:</strong> <span style={{ fontFamily: 'monospace' }}>{detailData.pasien.nik}</span></div>
                        <div><strong>No. RM:</strong> {detailData.pasien.no_rm}</div>
                        <div><strong>Penjamin:</strong> {detailData.pasien.jenis_pembayaran || 'MANDIRI'}</div>
                        <div><strong>Alamat:</strong> {detailData.pasien.alamat || '-'}</div>
                      </div>
                    </div>

                    <div style={{ padding: '0.9rem', background: '#f8fafc', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                        Pemeriksaan &amp; Tenaga Medis
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#0f172a', display: 'grid', gap: '0.25rem' }}>
                        <div>
                          <strong>Waktu Pemeriksaan:</strong>{' '}
                          {detailData.waktu_pemeriksaan
                            ? new Date(detailData.waktu_pemeriksaan).toLocaleString('id-ID')
                            : selectedRow.waktu}
                        </div>
                        <div><strong>Tenaga Medis:</strong> {detailData.tenaga_medis.nama || '-'}</div>
                        <div><strong>No. STR:</strong> {detailData.tenaga_medis.no_str || '-'}</div>
                        <div>
                          <strong>Status Koreksi:</strong>{' '}
                          {detailData.pemeriksaan.sudah_dikoreksi ? 'Sudah Dikoreksi' : 'Asli'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tanda Vital & Pemeriksaan Fisik */}
                  <div style={{ padding: '0.9rem', background: '#f0fdf4', borderRadius: '0.75rem', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#166534', textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                      Hasil Pemeriksaan Fisik &amp; Tanda Vital
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.45rem', fontSize: '0.83rem', color: '#14532d' }}>
                      <div><strong>Tekanan Darah:</strong> {detailData.tanda_vital.tekanan_darah || '-'}</div>
                      <div><strong>Nadi:</strong> {detailData.tanda_vital.nadi != null ? `${detailData.tanda_vital.nadi} x/mnt` : '-'}</div>
                      <div><strong>Respirasi:</strong> {detailData.tanda_vital.respirasi != null ? `${detailData.tanda_vital.respirasi} x/mnt` : '-'}</div>
                      <div><strong>Berat Badan:</strong> {detailData.tanda_vital.berat_badan != null ? `${detailData.tanda_vital.berat_badan} kg` : '-'}</div>
                      <div><strong>Tinggi Badan:</strong> {detailData.tanda_vital.tinggi_badan != null ? `${detailData.tanda_vital.tinggi_badan} cm` : '-'}</div>
                      <div><strong>DJJ:</strong> {detailData.tanda_vital.djj != null ? `${detailData.tanda_vital.djj} dpm` : '-'}</div>
                      <div><strong>TFU:</strong> {detailData.tanda_vital.tfu != null ? `${detailData.tanda_vital.tfu} cm` : '-'}</div>
                    </div>
                  </div>

                  {/* SOAP: Keluhan Utama, Pemeriksaan Fisik, Diagnosis, Rencana */}
                  <div style={{ display: 'grid', gap: '0.75rem', padding: '0.9rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#ffffff' }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#475569' }}>Keluhan Utama (Subjektif)</div>
                      <div style={{ fontSize: '0.86rem', color: '#0f172a', marginTop: '0.2rem' }}>{detailData.pemeriksaan.subjektif || '-'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#475569' }}>Riwayat &amp; Pemeriksaan Fisik (Objektif)</div>
                      <div style={{ fontSize: '0.86rem', color: '#0f172a', marginTop: '0.2rem' }}>{detailData.pemeriksaan.objektif || '-'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#475569' }}>Diagnosis (Asesmen)</div>
                      <div style={{ fontSize: '0.86rem', color: '#0f172a', marginTop: '0.2rem' }}>
                        {detailData.diagnosa_list.length > 0
                          ? detailData.diagnosa_list.map((d, idx) => (
                              <div key={idx}>• {d.nama_diagnosa}{d.kode_icd ? ` (${d.kode_icd})` : ''}</div>
                            ))
                          : detailData.pemeriksaan.asesmen || '-'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#475569' }}>Rencana &amp; Tindakan Medis</div>
                      <div style={{ fontSize: '0.86rem', color: '#0f172a', marginTop: '0.2rem' }}>
                        {detailData.pemeriksaan.rencana && <div style={{ marginBottom: '0.3rem' }}>{detailData.pemeriksaan.rencana}</div>}
                        {detailData.tindakan_list.length > 0 ? (
                          detailData.tindakan_list.map((t, idx) => (
                            <div key={idx}>• {t.nama_tindakan}{t.keterangan ? ` — ${t.keterangan}` : ''}</div>
                          ))
                        ) : (
                          !detailData.pemeriksaan.rencana && '-'
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Resep / Pengobatan */}
                  <div style={{ padding: '0.9rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#475569', marginBottom: '0.4rem' }}>
                      Resep / Pengobatan
                    </div>
                    {detailData.resep_list.length === 0 ? (
                      <div style={{ fontSize: '0.84rem', color: '#64748b' }}>Tidak ada resep obat tercatat.</div>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.84rem', color: '#0f172a', display: 'grid', gap: '0.25rem' }}>
                        {detailData.resep_list.map((r, idx) => (
                          <li key={idx}>
                            <strong>{r.nama_obat}</strong> ({r.jumlah} {r.satuan || 'unit'})
                            {r.dosis ? ` — ${r.dosis}` : ''}
                            {r.frekuensi ? ` (${r.frekuensi})` : ''}
                            {r.catatan ? ` — ${r.catatan}` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Catatan Medis Lainnya */}
                  {detailData.catatan_list.length > 0 && (
                    <div style={{ padding: '0.9rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#fffbeb' }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#92400e', marginBottom: '0.4rem' }}>
                        Catatan Medis Lainnya
                      </div>
                      <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.84rem', color: '#78350f' }}>
                        {detailData.catatan_list.map((c, idx) => (
                          <div key={idx}>
                            • {c.isi}
                            {c.penulis ? ` — (${c.penulis})` : ''}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <div style={{ padding: '0.95rem 1.4rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseDetail}
              >
                Tutup
              </button>
              {!selectedRow.sudah_dikoreksi && selectedRow.kunjungan_id && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const row = selectedRow;
                    handleCloseDetail();
                    onStartKoreksi(row);
                  }}
                >
                  Buat Koreksi RME
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RmeRiwayatView;
