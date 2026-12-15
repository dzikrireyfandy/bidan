import React, { useId } from 'react';
import type { PaginationMeta } from '../../api/types';

interface PaginationBarProps {
  meta?: PaginationMeta | null;
  page: number;
  perPage: number;
  rowCount: number;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
  onPerPageChange: (nextPerPage: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  meta,
  page,
  perPage,
  rowCount,
  loading = false,
  onPageChange,
  onPerPageChange
}) => {
  const selectId = useId();
  const currentPage = Number(meta?.current_page ?? meta?.page ?? page) || 1;
  const total = Number(meta?.total ?? rowCount) || 0;
  const lastPage = Math.max(1, Number(meta?.last_page ?? meta?.total_pages ?? Math.ceil(total / perPage)) || 1);

  return (
    <div className="pagination-bar" aria-label="Navigasi halaman tabel">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <span className="tabular-nums">
          Total <strong>{total}</strong> data (Halaman <strong>{currentPage}</strong> dari <strong>{lastPage}</strong>)
        </span>
        <label htmlFor={selectId} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <span>Baris:</span>
          <select
            id={selectId}
            className="field-select"
            style={{ width: 'auto', minHeight: '38px', padding: '0.3rem 0.6rem' }}
            value={perPage}
            disabled={loading}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
          >
            {[10, 25, 50, 100].map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={loading || currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        >
          Sebelumnya
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={loading || currentPage >= lastPage}
          onClick={() => onPageChange(Math.min(lastPage, currentPage + 1))}
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
};
