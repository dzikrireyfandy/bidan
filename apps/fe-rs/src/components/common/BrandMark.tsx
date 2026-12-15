import React from 'react';

interface BrandMarkProps {
  subtitle?: string;
  compact?: boolean;
  onDark?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  subtitle = 'Rumah Sakit Umum FTSD',
  compact = false,
  onDark = false
}) => {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.7rem' }}>
      <svg
        width={compact ? 34 : 40}
        height={compact ? 34 : 40}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="8"
          fill={onDark ? '#0F766E' : '#072B4A'}
          stroke={onDark ? '#5EEAD4' : '#0F766E'}
          strokeWidth="1.5"
        />
        <path
          d="M17 9H23V17H31V23H23V31H17V23H9V17H17V9Z"
          fill="#FFFFFF"
        />
      </svg>
      <span className="brand-wordmark">
        <span
          className="brand-title"
          style={onDark ? { color: '#FFFFFF', fontSize: compact ? '1.1rem' : '1.3rem' } : compact ? { fontSize: '1.1rem' } : undefined}
        >
          FTSD Medical Center
        </span>
        {subtitle && (
          <span
            className="brand-subtitle"
            style={onDark ? { color: '#CBD5E1' } : undefined}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};
