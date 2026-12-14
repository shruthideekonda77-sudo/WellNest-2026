import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary/15 text-primary',
        lavender: 'bg-lavender-100 text-lavender-700 dark:bg-lavender-700/30 dark:text-lavender-100',
        sage: 'bg-sage-100 text-sage-600 dark:bg-sage-600/30 dark:text-sage-100',
        blush: 'bg-blush-100 text-blush-500 dark:bg-blush-500/30 dark:text-blush-100',
        cream: 'bg-cream-200 text-foreground dark:bg-muted',
        outline: 'border border-border text-muted-foreground',
        destructive: 'bg-destructive/15 text-destructive',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
