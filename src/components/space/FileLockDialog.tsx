import { useState } from 'react';
import { Copy, KeyRound, Lock, ShieldAlert, Unlock } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import {
  lockFileWithPassword,
  removeFileLock,
  unlockFileSession,
  updateLockedFilePassword,
} from '@/services/spaceService';
import type { WellNestFile } from '@/types/wellnest';

interface FileLockDialogProps {
  file: WellNestFile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'lock' | 'unlock' | 'manage';
  onUpdated: (updatedFile: WellNestFile, unlockedContent?: Record<string, unknown>) => void;
}

export function FileLockDialog({ file, open, onOpenChange, mode, onUpdated }: FileLockDialogProps) {
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetFields = () => {
    setPassword('');
    setConfirmPassword('');
    setNewPassword('');
    setRecoveryInput('');
    setUseRecovery(false);
    setError(null);
  };

  const handleLock = async () => {
    setError(null);
    if (password.length < 4) {
      setError('Password or PIN must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { updatedFile, recoveryKey } = await lockFileWithPassword(file, password);
      setGeneratedRecoveryKey(recoveryKey);
      onUpdated(updatedFile);
      toast({ title: 'File encrypted & locked', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to lock file.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    setError(null);
    const secret = useRecovery ? recoveryInput : password;
    if (!secret.trim()) {
      setError(useRecovery ? 'Enter your recovery key.' : 'Enter the file password or PIN.');
      return;
    }
    setBusy(true);
    try {
      const { content } = await unlockFileSession(
        file,
        secret,
        useRecovery ? 'recovery' : 'password'
      );
      resetFields();
      onUpdated(file, content);
      onOpenChange(false);
      toast({ title: 'File unlocked in memory', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock file.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async () => {
    setError(null);
    if (newPassword.length < 4) {
      setError('New diary password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New diary passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const secret = useRecovery ? recoveryInput : password;
      if (!secret.trim()) {
        setError(useRecovery ? 'Enter the diary recovery key.' : 'Enter the current diary password.');
        return;
      }
      const updated = await updateLockedFilePassword(
        file,
        secret,
        newPassword,
        useRecovery ? 'recovery' : 'password'
      );
      resetFields();
      onUpdated(updated);
      onOpenChange(false);
      toast({ title: 'File lock password changed', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveLock = async () => {
    setError(null);
    if (useRecovery) {
      setError('First use Change Password with your recovery key. Then switch to the new diary password to remove protection.');
      return;
    }
    if (!password.trim()) {
      setError('Enter the current diary password.');
      return;
    }
    setBusy(true);
    try {
      const updated = await removeFileLock(file, password);
      resetFields();
      onUpdated(updated);
      onOpenChange(false);
      toast({ title: 'File lock removed', variant: 'info' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setGeneratedRecoveryKey(null);
          resetFields();
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === 'unlock' ? <Unlock className="h-5 w-5 text-primary" /> : <Lock className="h-5 w-5 text-primary" />}
            {mode === 'lock' && `Encrypt & Lock "${file.title}"`}
            {mode === 'unlock' && `Unlock "${file.title}"`}
            {mode === 'manage' && `Manage Protection for "${file.title}"`}
          </DialogTitle>
          <DialogDescription>
            This protection applies only to this diary file, not your WellNest account login. Content is encrypted
            client-side with AES-256-GCM before storage.
          </DialogDescription>
        </DialogHeader>

        {generatedRecoveryKey ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 p-4 text-xs space-y-2">
              <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
                <ShieldAlert className="h-4 w-4" /> Save Your File Recovery Key Now
              </div>
              <p className="text-amber-800 dark:text-amber-300">
                Because WellNest never stores your raw file password, this recovery key is the only way to
                decrypt this file if you forget your password.
              </p>
              <div className="flex items-center justify-between rounded-xl bg-white dark:bg-card border p-2.5 font-mono text-xs font-semibold">
                <span className="break-all">{generatedRecoveryKey}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard.writeText(generatedRecoveryKey);
                    toast({ title: 'Recovery key copied', variant: 'success' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <Button
              className="w-full"
              onClick={() => {
                setGeneratedRecoveryKey(null);
                resetFields();
                onOpenChange(false);
              }}
            >
              I Have Saved My Recovery Key
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}

            {mode === 'lock' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">File Password or PIN</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 4 characters"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Confirm Password or PIN</label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password or PIN"
                  />
                </div>
                <Button className="w-full" onClick={handleLock} disabled={busy}>
                  {busy ? 'Encrypting...' : 'Encrypt & Lock File'}
                </Button>
              </>
            )}

            {mode === 'unlock' && (
              <>
                {useRecovery ? (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Recovery Key</label>
                    <Input
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value)}
                      placeholder="WNST-XXXX-XXXX-XXXX-..."
                      className="font-mono"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">File Password or PIN</label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter file password"
                    />
                  </div>
                )}

                <Button className="w-full" onClick={handleUnlock} disabled={busy}>
                  {busy ? 'Deriving Key...' : 'Unlock File'}
                </Button>

                <button
                  type="button"
                  onClick={() => setUseRecovery((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline mx-auto"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {useRecovery ? 'Use file password instead' : 'Forgot file password? Use recovery key'}
                </button>
              </>
            )}

            {mode === 'manage' && (
              <div className="space-y-4">
                {useRecovery ? (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Diary Recovery Key</label>
                    <Input
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value)}
                      placeholder="WNST-XXXX-XXXX-XXXX-..."
                      className="font-mono"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Current Diary Password</label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Verify current diary password"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">New Diary Password (to change)</label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 4 characters"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Confirm New Diary Password</label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat the new password"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button className="flex-1" onClick={handleChangePassword} disabled={busy}>
                    {busy ? 'Updating...' : 'Change Password'}
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={handleRemoveLock}
                    disabled={busy}
                  >
                    {busy ? 'Verifying...' : 'Remove Protection'}
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() => setUseRecovery((value) => !value)}
                  className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline mx-auto"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {useRecovery ? 'Use current diary password instead' : 'Forgot diary password? Use recovery key'}
                </button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
