import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import type { KontenPublik } from '../api/types';

interface TestimonialItem {
  id: string;
  nama: string;
  layanan: string;
  ulasan: string;
  waktu: string;
  rating: number;
}

interface TestimonialSectionProps {
  isLoading?: boolean;
}

export const TestimonialSection: React.FC<TestimonialSectionProps> = ({ isLoading: propLoading = false }) => {
  const [testimonies, setTestimonies] = useState<TestimonialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [carouselStart, setCarouselStart] = useState(0);

  const visibleCount = testimonies.length > 5 ? 5 : testimonies.length;
  const visibleTestimonies = testimonies.slice(carouselStart, carouselStart + visibleCount);

  useEffect(() => {
    // Tarik data testimoni publik langsung dari backend database
    apiClient.post<{ success: boolean; data: KontenPublik[] }>('/public/konten/list', { tipe: 'TESTIMONI', limit: 12 })
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          const filtered = res.data.data
            .filter((k: KontenPublik) => k.tipe === 'TESTIMONI')
            .sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0))
            .map((k: KontenPublik, idx: number) => ({
              id: k.konten_id || `TESTI-${idx}`,
              nama: k.judul || 'Ny. S.',
              layanan: 'Asuhan Kebidanan',
              ulasan: k.isi,
              waktu: k.updated_at ? new Date(k.updated_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : 'Terbaru',
              rating: 5
            }));
          setTestimonies(filtered);
        } else {
          setTestimonies([]);
        }
      })
      .catch(() => {
        setTestimonies([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const isShowLoading = propLoading || loading;
  if (!isShowLoading && testimonies.length === 0) {
    return null;
  }

  return (
    <section style={{ padding: '5.5rem 0', background: 'var(--bg-page)' }}>
      <div className="container">
        <div className="section-header">
          <div className="section-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span>Ulasan Pasien</span>
          </div>
          <h2 className="section-title">Pengalaman Asuhan Kebidanan</h2>
          <p className="section-subtitle">
            Kesan nyata para ibu dan keluarga yang telah mempercayakan persalinan dan kesehatan kehamilannya di Praktik Mandiri Bidan Ria Indrasti.
          </p>
        </div>

        {isShowLoading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.75rem' }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-hover" style={{ padding: '2rem', height: '220px' }}>
                <div className="skeleton skeleton-badge" style={{ marginBottom: '1rem' }}></div>
                <div className="skeleton skeleton-text"></div>
                <div className="skeleton skeleton-text" style={{ width: '85%' }}></div>
                <div className="skeleton skeleton-text" style={{ width: '60%', marginTop: '1.5rem' }}></div>
              </div>
            ))}
          </div>
        ) : testimonies.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', background: '#ffffff', borderRadius: '16px', border: '1px dashed var(--border-medium)', color: 'var(--color-slate-500)' }}>
            <p style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--color-slate-700)', marginBottom: '0.25rem' }}>
              Belum Ada Ulasan Pasien
            </p>
            <p style={{ fontSize: '0.875rem' }}>
              Ulasan kepuasan asuhan dari pasien akan ditampilkan di sini setelah diverifikasi.
            </p>
          </div>
        ) : (
          <div style={{ position: 'relative', marginBottom: '1rem' }}>
            <div
              className="testimonial-carousel-wrap"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                overflow: 'hidden',
                position: 'relative'
              }}
            >
              <button
                type="button"
                disabled={carouselStart === 0}
                onClick={() => setCarouselStart((p) => Math.max(0, p - 1))}
                className="btn btn-secondary"
                style={{
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.75rem',
                  borderRadius: '8px',
                  zIndex: 2,
                  background: carouselStart === 0 ? '#e5e7eb' : '#ffffff',
                  border: carouselStart === 0 ? '1px solid #d1d5db' : '1px solid #e5e7eb',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
              </button>

              <div
                className="testimonial-scroll"
                style={{
                  display: 'flex',
                  gap: '1.25rem',
                  overflowX: testimonies.length > 5 ? 'auto' : 'visible',
                  scrollBehavior: 'smooth',
                  padding: '0.25rem 0',
                  marginBottom: '-0.5rem'
                }}
              >
                {visibleTestimonies.map((t) => (
                  <div
                    key={t.id}
                    className="card-hover"
                    style={{
                      padding: '1.5rem',
                      background: '#ffffff',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      minWidth: testimonies.length > 5 ? '220px' : 'auto',
                      flexShrink: 0
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', marginBottom: '0.75rem', color: '#f59e0b' }}>
                        {[...Array(t.rating)].map((_, idx) => (
                          <svg key={idx} width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                          </svg>
                        ))}
                      </div>

                      <p style={{ fontSize: '0.875rem', color: 'var(--color-slate-700)', lineHeight: '1.5', fontStyle: 'italic', marginBottom: '1rem' }}>
                        "{t.ulasan}"
                      </p>
                    </div>

                    <div style={{ paddingTop: '1rem', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-slate-900)' }}>{t.nama}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--color-primary)', fontWeight: 600 }}>{t.layanan}</div>
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--color-slate-400)' }}>{t.waktu}</span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={carouselStart >= Math.max(0, testimonies.length - visibleCount)}
                onClick={() => setCarouselStart((p) => Math.min(Math.max(0, testimonies.length - visibleCount), p + 1))}
                className="btn btn-secondary"
                style={{
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.75rem',
                  borderRadius: '8px',
                  zIndex: 2,
                  background: carouselStart >= Math.max(0, testimonies.length - visibleCount) ? '#e5e7eb' : '#ffffff',
                  border: carouselStart >= Math.max(0, testimonies.length - visibleCount) ? '1px solid #d1d5db' : '1px solid #e5e7eb',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
            </div>
            {testimonies.length > 5 && (
              <div style={{ textAlign: 'center', marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--color-slate-500)' }}>
                Menampilkan {carouselStart + 1}–{Math.min(carouselStart + visibleCount, testimonies.length)} dari {testimonies.length} ulasan
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
