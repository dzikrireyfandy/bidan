import React from 'react';

interface StatePanelProps {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  description?: string;
  onRetry?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export const StatePanel: React.FC<StatePanelProps> = ({
  kind,
  title,
  description,
  onRetry,
  actionLabel,
  onAction
}) => {
  return (
    <div
      className="state-panel"
      role={kind === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <p className="state-panel-title">{title}</p>
      {description && <p style={{ fontSize: '0.88rem', maxWidth: '52ch', margin: '0 auto' }}>{description}</p>}
      {kind === 'error' && onRetry && (
        <div style={{ marginTop: '1rem' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
            Coba Muat Ulang
          </button>
        </div>
      )}
      {actionLabel && onAction && (
        <div style={{ marginTop: '1rem' }}>
          <button type="button" className="btn btn-navy btn-sm" onClick={onAction}>
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
};
