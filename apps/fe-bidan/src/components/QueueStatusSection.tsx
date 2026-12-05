import React, { useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { AntreanItem } from '../api/types';

interface QueueStatusSectionProps {
  isLoading?: boolean;
}

export const QueueStatusSection: React.FC<QueueStatusSectionProps> = ({ isLoading = false }) => {
  const [antreanList, setAntreanList] = useState<AntreanItem[]>([]);
  const [listLoading, setListLoading] = useState(false);

  useEffect(() => {
    const loadAntrean = async () => {
      setListLoading(true);
      try {
        const res = await apiClient.post<{ success: boolean; data: AntreanItem[] }>('/public/antrean/list', {});
        if (res.data?.success && Array.isArray(res.data.data)) {
          setAntreanList(res.data.data);
        }
      } catch {
        setAntreanList([]);
      } finally {
        setListLoading(false);
      }
    };
    void loadAntrean();
  }, []);

  return (
    <section id="antrean" style={{ padding: '5rem 0', background: '#ffffff', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)' }}>
      <div className="container">
        <div className="section-header">
          <div className="section-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
            </svg>
            <span>Transparansi Sesi</span>
          </div>
          <h2 className="section-title">Status Antrean Ruang Tunggu</h2>
          <p className="section-subtitle">
            Pantau pergerakan antrean pasien secara transparan untuk meminimalkan waktu tunggu di klinik. Data ditampilkan tanpa mengidentifikasi pasien.
          </p>
        </div>

        {isLoading || listLoading ? (
          <div className="queue-box">
            <div className="skeleton" style={{ height: '300px', borderRadius: '16px' }}></div>
          </div>
        ) : (
          <div className="queue-box">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', alignItems: 'center' }}>
              {/* Active Serving Display */}
              <div style={{ background: '#faf5fe', padding: '2rem', borderRadius: '16px', border: '1px solid #efe8f6', textAlign: 'center' }}>
                <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Status Sesi Saat Ini
                </span>
                <div style={{ fontSize: '3.25rem', fontWeight: 900, color: 'var(--color-primary-dark)', lineHeight: 1.1, margin: '0.75rem 0' }}>
                  SIAP
                </div>
                <div style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-slate-800)' }}>
                  Layanan Konsultasi &amp; Pemeriksaan
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--color-slate-500)', marginTop: '0.35rem' }}>
                  Loket Bidan Ria Indrasti
                </div>
              </div>

              {/* Next in Queue List */}
              <div>
                <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-slate-900)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <polyline points="12 6 12 12 16 14"/>
                  </svg>
                  <span>Antrean Menunggu</span>
                </h4>

                {antreanList.length === 0 ? (
                  <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '12px', border: '1px dashed var(--border-medium)', textAlign: 'center', color: 'var(--color-slate-500)', fontSize: '0.875rem' }}>
                    Belum ada antrean pasien yang sedang menunggu saat ini. Pasien dipersilakan mendaftar secara online atau langsung di loket.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {antreanList.map((a) => (
                      <div key={a.antrean_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1.15rem', background: '#f8fafc', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-primary-dark)' }}>
                            {a.nomor_antrean}
                          </span>
                          <div>
                            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-slate-800)' }}>{a.nama_samaran}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)' }}>{a.nama_layanan}</div>
                          </div>
                        </div>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-slate-600)', background: '#ffffff', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                          {a.status || 'MENUNGGU'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
