import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MailCheck, RefreshCw } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

export function VerifyEmailPage() {
  const { isConfigured } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const initialEmail = (location.state as { email?: string } | null)?.email || '';
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    if (!email.trim()) {
      toast({ title: 'Enter your email address', variant: 'error' });
      return;
    }
    if (!isConfigured || !supabase) {
      toast({ title: 'Supabase is not configured', variant: 'error' });
      return;
    }

    setSending(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    setSending(false);
    if (error) {
      toast({ title: 'Failed to resend email', description: error.message, variant: 'error' });
      return;
    }
    toast({ title: 'Verification email resent', description: `Check ${email}`, variant: 'success' });
  };

  return (
    <AuthLayout
      title="Verify your email address"
      subtitle="We sent a confirmation link so your private workspace stays protected."
    >
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-primary">
          <MailCheck className="h-6 w-6" />
        </div>
        <p className="text-sm text-muted-foreground">
          {email
            ? `Click the verification link sent to ${email}, then sign in to your workspace.`
            : 'Click the verification link in your inbox, then sign in to your workspace.'}
        </p>

        <div className="space-y-2 pt-2 text-left">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="resendEmail">
            Need another link?
          </label>
          <div className="flex gap-2">
            <Input
              id="resendEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="button" variant="outline" onClick={handleResend} disabled={sending}>
              <RefreshCw className={`h-4 w-4 ${sending ? 'animate-spin' : ''}`} />
              Resend
            </Button>
          </div>
        </div>

        <Button asChild className="w-full">
          <Link to="/login">Go to Sign In</Link>
        </Button>
      </div>
    </AuthLayout>
  );
}
