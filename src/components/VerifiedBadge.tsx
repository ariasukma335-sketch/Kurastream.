import {useId} from 'react';

interface VerifiedBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function VerifiedBadge({size = 'md', className = ''}: VerifiedBadgeProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `kurastream-verified-blue-${uid}`;
  const dims =
    size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  return (
    <span
      title="Akun Premium Terverifikasi"
      aria-label="Terverifikasi"
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-full w-full drop-shadow-[0_2px_8px_rgba(29,155,240,0.65)]">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#1D9BF0" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gradId})`}
          d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34Z"
        />
        <path
          fill="#FFFFFF"
          d="M10.54 16.2 6.8 12.46l1.42-1.42 2.32 2.32 5.24-5.24 1.42 1.42-6.66 6.66Z"
        />
      </svg>
    </span>
  );
}
