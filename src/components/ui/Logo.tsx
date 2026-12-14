import { cn } from '@/lib/utils';

export function WellNestLogo({
  className,
  showTagline = false,
  size = 'md',
}: {
  className?: string;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative flex items-center justify-center rounded-2xl bg-gradient-to-br from-lavender-100 via-cream-100 to-sage-100 border border-lavender-200/80 shadow-sm',
          iconSize
        )}
      >
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M7 19.5C7 25.299 11.925 30 18 30C24.075 30 29 25.299 29 19.5"
            stroke="#8C6EC7"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M11 21.5C12.8 24.4 15.2 25.8 18 25.8C20.8 25.8 23.2 24.4 25 21.5"
            stroke="#5F886A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M18 7C14.5 10.2 13.5 13.8 15 17.5C16.2 17.9 17.3 18.1 18 18.1C18.7 18.1 19.8 17.9 21 17.5C22.5 13.8 21.5 10.2 18 7Z"
            fill="#DED4F1"
            stroke="#7454B0"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="13" r="1.7" fill="#C56787" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={cn('font-serif font-semibold tracking-tight text-foreground', textSize)}>
          Well<span className="text-primary">Nest</span>
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-muted-foreground tracking-wide mt-0.5">
            Your Life. Your Space. Your Way.
          </span>
        )}
      </div>
    </div>
  );
}
