import { useState } from 'react';
import { BRANDING } from '@/lib/constants';
import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export function Logo({ className, size = 'md', inverted = false }: LogoProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';

  if (failed) {
    return (
      <div
        className={cn(
          dims,
          'flex shrink-0 items-center justify-center rounded-md border font-display text-sm font-bold tracking-tight',
          inverted
            ? 'border-[#C6A664]/50 bg-[#C6A664]/15 text-[#E8D2A0]'
            : 'border-[var(--accent-brass)]/40 bg-[var(--accent-brass-soft)] text-[var(--accent-brass-ink)]',
          className
        )}
        aria-label={BRANDING.product}
      >
        L1
      </div>
    );
  }

  return (
    <img
      src={BRANDING.logoUrl}
      alt={`${BRANDING.company} logo`}
      onError={() => setFailed(true)}
      className={cn(dims, 'shrink-0 rounded-md object-contain', className)}
    />
  );
}
