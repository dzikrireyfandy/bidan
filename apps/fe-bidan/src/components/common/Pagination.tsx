import React from 'react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  perPage?: number;
  total?: number;
  onPerPageChange?: (limit: number) => void;
  perPageOptions?: number[];
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  perPage,
  total,
  onPerPageChange,
  perPageOptions = [10, 25, 50, 100]
}) => {
  if (totalPages <= 1 && !onPerPageChange && total === undefined) return null;

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 3) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 2) {
        pages.push(1, 2, 3);
        if (totalPages > 3) pages.push('...', totalPages);
      } else if (currentPage >= totalPages - 1) {
        pages.push(1, '...', totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage, '...', totalPages);
      }
    }
    return pages;
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.6rem',
        padding: '0.75rem 1rem'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', fontSize: '0.78rem', color: '#64748b' }}>
        {total !== undefined && (
          <span>
            Total <strong>{total.toLocaleString('id-ID')}</strong> data · Hal. <strong>{currentPage}</strong> / {Math.max(1, totalPages)}
          </span>
        )}
        {onPerPageChange && perPage !== undefined && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span>Tampilkan:</span>
            <select
              className="dash-select"
              value={perPage}
              onChange={(e) => onPerPageChange(Number(e.target.value))}
              style={{ padding: '0.2rem 0.45rem', fontSize: '0.76rem', width: 'auto', minWidth: '64px' }}
            >
              {perPageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="btn btn-secondary"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', borderRadius: '6px' }}
          >
            &laquo; Prev
          </button>

          {getPageNumbers().map((p, idx) =>
            typeof p === 'number' ? (
              <button
                key={idx}
                type="button"
                className={`btn ${currentPage === p ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', borderRadius: '6px' }}
                onClick={() => onPageChange(p)}
              >
                {p}
              </button>
            ) : (
              <span key={idx} style={{ padding: '0 0.25rem', color: '#9ca3af', fontSize: '0.75rem' }}>
                {p}
              </span>
            )
          )}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="btn btn-secondary"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', borderRadius: '6px' }}
          >
            Next &raquo;
          </button>
        </div>
      )}
    </div>
  );
};

export default Pagination;
