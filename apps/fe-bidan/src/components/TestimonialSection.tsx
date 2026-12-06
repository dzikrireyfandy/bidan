import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { apiClient } from '../api/client';
import type { KontenPublik } from '../api/types';

interface TestimonialItem {
  id: string;
  namaInisial: string;
  hurufAvatar: string;
  layanan: string;
  ulasan: string;
  waktu: string;
  rating: number;
}

interface TestimonialSectionProps {
  isLoading?: boolean;
}

/**
 * Mengonversi nama lengkap menjadi format inisial hanya untuk tampilan publik.
 * Contoh: "Ghazy Hikmatiar" -> "G. H.", "Siti Nurhaliza Putri" -> "S. N. P."
 */
export const formatInisialNama = (raw: string): string => {
  const cleaned = (raw || '').trim();
  if (!cleaned) return 'P.';
  const parts = cleaned
    .split(/[\s.]+/)
    .map((part) => part.replace(/[^A-Za-zÀ-ÿ]/g, ''))
    .filter((part) => part.length > 0);
  if (parts.length === 0) return 'P.';
  return parts.map((part) => `${part.charAt(0).toUpperCase()}.`).join(' ');
};

const TestimonialCard: React.FC<{ item: TestimonialItem }> = ({ item }) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const updateScrollState = () => {
    const el = scrollRef.current;
    if (!el) return;
    const isScrollable = el.scrollHeight > el.clientHeight + 2;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
    setHasMoreBelow(isScrollable && !atBottom);
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateScrollState());
      ro.observe(el);
    }

    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      (document as any).fonts.ready.then(() => updateScrollState()).catch(() => {});
    }

    return () => {
      if (ro) ro.disconnect();
    };
  }, [item.ulasan]);

  return (
    <article className="testimonial-card card-hover">
      <div className="testimonial-card-body">
        <div className="testimonial-card-top">
          <div className="testimonial-stars" aria-label={`Rating ${item.rating} dari 5`}>
            {[...Array(item.rating)].map((_, idx) => (
              <svg key={idx} width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            ))}
          </div>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="currentColor"
            style={{ color: 'var(--color-primary-tint)', flexShrink: 0 }}
            aria-hidden="true"
          >
            <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
          </svg>
        </div>

        <div className={`testimonial-quote-wrap ${hasMoreBelow ? 'testimonial-quote-wrap--fade' : ''}`}>
          <div
            ref={scrollRef}
            data-lenis-prevent=""
            onScroll={updateScrollState}
            className="testimonial-quote-scroll"
          >
            <p className="testimonial-quote">&ldquo;{item.ulasan}&rdquo;</p>
          </div>
        </div>
      </div>

      <div className="testimonial-card-footer">
        <div className="testimonial-author">
          <div className="testimonial-avatar" aria-hidden="true">
            {item.hurufAvatar}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="testimonial-author-name">{item.namaInisial}</div>
            <div className="testimonial-author-role">{item.layanan}</div>
          </div>
        </div>
        <span className="testimonial-date">{item.waktu}</span>
      </div>
    </article>
  );
};

const CARDS_PER_PAGE = 3;

export const TestimonialSection: React.FC<TestimonialSectionProps> = ({ isLoading: propLoading = false }) => {
  const [testimonies, setTestimonies] = useState<TestimonialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageIndex, setPageIndex] = useState(0);

  useEffect(() => {
    apiClient
      .post<{ success: boolean; data: KontenPublik[] }>('/public/konten/list', { tipe: 'TESTIMONI', limit: 24 })
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          const filtered = res.data.data
            .filter((k: KontenPublik) => k.tipe === 'TESTIMONI')
            .sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0))
            .map((k: KontenPublik, idx: number) => {
              const inisial = formatInisialNama(k.judul || '');
              return {
                id: k.konten_id || `TESTI-${idx}`,
                namaInisial: inisial,
                hurufAvatar: inisial.charAt(0) || 'P',
                layanan: 'Asuhan Kebidanan',
                ulasan: k.isi,
                waktu: k.updated_at
                  ? new Date(k.updated_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })
                  : 'Terbaru',
                rating: 5
              };
            });
          setTestimonies(filtered);
          setPageIndex(0);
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

  const totalPages = Math.max(1, Math.ceil(testimonies.length / CARDS_PER_PAGE));
  const safePage = Math.min(pageIndex, totalPages - 1);
  const startIdx = safePage * CARDS_PER_PAGE;
  const visibleTestimonies = testimonies.slice(startIdx, startIdx + CARDS_PER_PAGE);

  return (
    <section style={{ padding: '5.5rem 0', background: 'var(--bg-page)' }}>
      <div className="container">
        <div className="section-header">
          <div className="section-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Ulasan Pasien</span>
          </div>
          <h2 className="section-title">Pengalaman Asuhan Kebidanan</h2>
          <p className="section-subtitle">
            Kesan nyata para ibu dan keluarga yang telah mempercayakan persalinan dan kesehatan kehamilannya di Praktik Mandiri Bidan Ria Indrasti.
          </p>
        </div>

        {isShowLoading ? (
          <div className="testimonial-grid">
            {[1, 2, 3].map((i) => (
              <div key={i} className="testimonial-card">
                <div className="skeleton skeleton-badge" style={{ marginBottom: '1rem' }} />
                <div className="skeleton skeleton-text" />
                <div className="skeleton skeleton-text" style={{ width: '85%' }} />
                <div className="skeleton skeleton-text" style={{ width: '60%', marginTop: '1.5rem' }} />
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
          <div>
            <div className="testimonial-grid">
              {visibleTestimonies.map((t) => (
                <TestimonialCard key={t.id} item={t} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="testimonial-nav">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                  className="btn btn-secondary testimonial-nav-btn"
                  aria-label="Ulasan sebelumnya"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <span className="testimonial-nav-info">
                  Menampilkan {startIdx + 1}&ndash;{Math.min(startIdx + CARDS_PER_PAGE, testimonies.length)} dari {testimonies.length} ulasan
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                  className="btn btn-secondary testimonial-nav-btn"
                  aria-label="Ulasan berikutnya"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
