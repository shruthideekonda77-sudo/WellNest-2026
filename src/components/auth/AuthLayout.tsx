import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { WellNestLogo } from '@/components/ui/Logo';
import { useAuth } from '@/contexts/AuthContext';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { isConfigured } = useAuth();

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-background">
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-gradient-to-br from-lavender-100 via-cream-100 to-sage-100 dark:from-lavender-700/20 dark:via-background dark:to-sage-600/10 p-10 border-r border-border">
        <Link to="/">
          <WellNestLogo showTagline size="lg" />
        </Link>
        <div className="space-y-4 max-w-md">
          <h2 className="font-serif text-3xl font-semibold text-foreground leading-snug">
            One calm workspace for your plans, notes, memories, and visual pages.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every account receives an isolated private workspace protected by Supabase authentication, Row Level
            Security, and optional client-side AES-256-GCM file locking.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-sage-600" />
          Private by design · No social feeds · Your data stays yours
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-center px-4 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Link to="/">
              <WellNestLogo size="md" />
            </Link>
          </div>

          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {!isConfigured && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 p-4 text-xs space-y-1.5"
            >
              <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Supabase Backend Credentials Required
              </div>
              <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> are not configured in{' '}
                <code>.env.local</code>. Real authentication and database persistence will activate as soon as
                you connect your Supabase project (see <code>README.md</code>).
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card p-6 shadow-card">{children}</div>
        </div>
      </div>
    </div>
  );
}
