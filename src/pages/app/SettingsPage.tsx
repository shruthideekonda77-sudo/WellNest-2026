import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, LogOut, Moon, Shield, Sun, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase';
import {
  exportUserWorkspaceData,
  requestAccountDeletion,
  updatePreferences,
  updateProfile,
  uploadProfileAvatar,
} from '@/services/profileService';
import type { ColorMode, ThemeName } from '@/types/wellnest';

export function SettingsPage() {
  const { user, profile, preferences, refreshProfile, setThemePreference, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [newPassword, setNewPassword] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const theme = preferences?.theme ?? 'lavender-cream';
  const colorMode = preferences?.color_mode ?? 'light';

  const handleSaveProfile = async () => {
    if (!user) return;
    await updateProfile(user.id, { full_name: fullName.trim(), bio: bio.trim() });
    await refreshProfile();
    toast({ title: 'Profile updated', variant: 'success' });
  };

  const handleAvatarUpload = async (files: FileList | null) => {
    if (!user || !files?.[0]) return;
    try {
      await uploadProfileAvatar(user.id, files[0]);
      await refreshProfile();
      toast({ title: 'Profile photo updated', variant: 'success' });
    } catch (err) {
      toast({ title: 'Upload failed', description: err instanceof Error ? err.message : '', variant: 'error' });
    }
  };

  const handleChangeAccountPassword = async () => {
    if (!supabase || newPassword.length < 8) {
      toast({ title: 'Password must be at least 8 characters', variant: 'error' });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast({ title: 'Password change failed', description: error.message, variant: 'error' });
      return;
    }
    setNewPassword('');
    toast({ title: 'Account password updated', variant: 'success' });
  };

  const handleExportWorkspace = async () => {
    if (!user) return;
    const payload = await exportUserWorkspaceData(user.id);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wellnest-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Workspace data exported', variant: 'success' });
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    try {
      await requestAccountDeletion();
      await signOut();
      navigate('/', { replace: true });
      toast({ title: 'Account deleted', variant: 'info' });
    } catch (err) {
      toast({
        title: 'Account deletion failed',
        description: err instanceof Error ? err.message : 'Ensure account-delete Edge Function is deployed.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">Profile & Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, appearance, reminders, file security defaults, and data exports.
        </p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Profile</CardTitle>
          <CardDescription>Your identity inside your private WellNest workspace.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Avatar" className="h-16 w-16 rounded-2xl object-cover" />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-lavender-100 flex items-center justify-center font-serif text-xl font-semibold text-primary">
                {(profile?.full_name || user?.email || 'W')[0].toUpperCase()}
              </div>
            )}
            <label className="cursor-pointer">
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleAvatarUpload(e.target.files)} />
              <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-medium hover:bg-muted">
                <Upload className="h-3.5 w-3.5" /> Change Profile Photo
              </span>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Full Name</label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Email</label>
              <Input value={user?.email || ''} disabled />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Short Bio</label>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Student, creator, notes..." />
          </div>

          <Button onClick={handleSaveProfile}>Save Profile</Button>
        </CardContent>
      </Card>

      {/* Appearance & Themes */}
      <Card>
        <CardHeader>
          <CardTitle>Theme & Appearance</CardTitle>
          <CardDescription>Choose a calm palette and light or dark mode.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium">
              {colorMode === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              Dark Mode
            </div>
            <Switch
              checked={colorMode === 'dark'}
              onCheckedChange={(checked) =>
                setThemePreference(theme, (checked ? 'dark' : 'light') as ColorMode)
              }
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            {(
              [
                ['lavender-cream', 'Lavender & Cream', '#8C6EC7'],
                ['sage-garden', 'Sage Garden', '#5F886A'],
                ['blush-editorial', 'Blush Editorial', '#C56787'],
              ] as Array<[ThemeName, string, string]>
            ).map(([id, label, swatch]) => (
              <button
                key={id}
                type="button"
                onClick={() => setThemePreference(id, colorMode)}
                className={`flex items-center gap-3 rounded-xl border p-3 text-sm font-medium ${
                  theme === id ? 'border-primary bg-muted/60' : 'border-border'
                }`}
              >
                <span className="h-5 w-5 rounded-full" style={{ backgroundColor: swatch }} />
                {label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Notification & Security Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Reminders & File-Lock Security</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm">Browser Notifications</span>
            <Switch
              checked={preferences?.browser_notifications ?? true}
              onCheckedChange={async (checked) => {
                if (!user) return;
                await updatePreferences(user.id, { browser_notifications: checked });
                await refreshProfile();
              }}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Default Reminder Lead Time (minutes)</label>
              <Input
                type="number"
                defaultValue={preferences?.default_reminder_minutes ?? 15}
                onBlur={async (e) => {
                  if (!user) return;
                  await updatePreferences(user.id, {
                    default_reminder_minutes: Number(e.target.value) || 15,
                  });
                  await refreshProfile();
                }}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium flex items-center gap-1.5">
                <Shield className="h-4 w-4 text-primary" /> Auto-Relock Locked Files After
              </label>
              <select
                value={preferences?.auto_lock_minutes ?? 5}
                onChange={async (e) => {
                  if (!user) return;
                  await updatePreferences(user.id, { auto_lock_minutes: Number(e.target.value) });
                  await refreshProfile();
                  toast({ title: 'Auto-lock timer updated', variant: 'success' });
                }}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value={1}>1 minute of inactivity</option>
                <option value={5}>5 minutes of inactivity</option>
                <option value={15}>15 minutes of inactivity</option>
                <option value={30}>30 minutes of inactivity</option>
                <option value={0}>Only on manual lock or logout</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Password, Data Export & Account */}
      <Card>
        <CardHeader>
          <CardTitle>Account Security & Data Ownership</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="password"
              className="max-w-xs"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New account password (min 8 chars)"
            />
            <Button variant="outline" onClick={handleChangeAccountPassword}>
              Update Password
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border">
            <Button variant="outline" onClick={handleExportWorkspace}>
              <Download className="h-4 w-4" /> Export Account Data (JSON)
            </Button>
            <Button variant="outline" onClick={signOut}>
              <LogOut className="h-4 w-4" /> Logout
            </Button>
            <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
              <Trash2 className="h-4 w-4" /> Delete Account
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete WellNest Account Permanently</DialogTitle>
            <DialogDescription>
              This permanently removes your folders, files, journals, visual spreads, media, and daily tasks.
              Type <strong>DELETE</strong> to confirm.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="Type DELETE"
          />
          <Button
            variant="destructive"
            disabled={deleteConfirmText !== 'DELETE'}
            onClick={handleDeleteAccount}
          >
            Permanently Delete My Account
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
