import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { WellNestLogo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import {
  createInAppNotification,
  listNotifications,
  listReminders,
  markNotificationRead,
  showBrowserNotification,
} from '@/services/calendarService';
import type { AppNotification, Reminder } from '@/types/wellnest';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/space', label: 'My Space', icon: FolderKanban, end: false },
  { to: '/app/daily', label: 'Daily Journal', icon: NotebookPen, end: false },
  { to: '/app/calendar', label: 'Calendar & Reminders', icon: CalendarIcon, end: false },
  { to: '/app/insights', label: 'Insights', icon: BarChart3, end: false },
] as const;

export function AppLayout() {
  const { user, profile, preferences, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [triggeredIds] = useState(() => new Set<string>());

  useEffect(() => {
    if (!user) return;
    let active = true;

    const syncRemindersAndNotifs = async () => {
      try {
        const [notifs, reminders] = await Promise.all([
          listNotifications(user.id),
          listReminders(user.id),
        ]);
        if (!active) return;
        setNotifications(notifs);

        const now = Date.now();
        const due = reminders.filter((r: Reminder) => {
          if (r.status !== 'pending') return false;
          const target = new Date(r.remind_at).getTime() - (r.advance_minutes || 0) * 60_000;
          return target <= now && !triggeredIds.has(r.id);
        });

        for (const r of due) {
          triggeredIds.add(r.id);
          if (r.notify_in_app) {
            const linkPath = r.related_file_id
              ? `/app/space/file/${r.related_file_id}`
              : r.related_task_id
                ? '/app/daily'
                : '/app/calendar';
            const created = await createInAppNotification(user.id, {
              reminder_id: r.id,
              title: r.title,
              body: r.description || 'Scheduled reminder is due.',
              link_path: linkPath,
            });
            setNotifications((prev) => [created, ...prev]);
          }
          if (r.notify_browser && preferences?.browser_notifications !== false) {
            showBrowserNotification(r.title, r.description || 'Scheduled reminder from WellNest');
          }
        }
      } catch {
        // Keep layout silent if tables aren't yet migrated
      }
    };

    syncRemindersAndNotifs();
    const timer = window.setInterval(syncRemindersAndNotifs, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user, preferences?.browser_notifications, triggeredIds]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Friend';

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-card/80 backdrop-blur-sm">
        <div className="flex h-16 items-center px-5 border-b border-border/70">
          <Link to="/app">
            <WellNestLogo size="md" />
          </Link>
        </div>

        <nav className="flex-1 space-y-1.5 p-4" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-lavender-100 text-lavender-700 shadow-sm dark:bg-lavender-700/30 dark:text-lavender-100'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-border/70">
          <div className="rounded-2xl bg-cream-100 dark:bg-muted/60 p-3.5 text-xs space-y-1">
            <p className="font-semibold text-foreground">Private Workspace</p>
            <p className="text-muted-foreground">Protected by RLS & optional AES-GCM file locking.</p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-background/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <Link to="/app" className="lg:hidden">
              <WellNestLogo size="sm" />
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {/* In-App Notifications Popover */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blush-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-card p-3 shadow-elevated z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="font-serif text-sm font-semibold">Reminders & Alerts</span>
                    <Badge variant="lavender">{unreadCount} new</Badge>
                  </div>
                  <div className="mt-2 max-h-72 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        No notifications yet. Reminders will appear here when due.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            await markNotificationRead(n.id);
                            setNotifications((prev) =>
                              prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                            );
                            setNotifOpen(false);
                            navigate(n.link_path || '/app/calendar');
                          }}
                          className={cn(
                            'w-full text-left rounded-xl p-2.5 text-xs transition-colors border',
                            n.is_read
                              ? 'border-transparent hover:bg-muted'
                              : 'border-lavender-200 bg-lavender-50/60 dark:bg-lavender-700/20'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground truncate">{n.title}</span>
                            {!n.is_read && <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />}
                          </div>
                          {n.body && <p className="mt-0.5 text-muted-foreground line-clamp-2">{n.body}</p>}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Menu (Access Settings & Logout) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-sm hover:bg-muted transition-colors"
                aria-label="User profile menu"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayName}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-lavender-100 text-lavender-700">
                    <UserIcon className="h-4 w-4" />
                  </div>
                )}
                <span className="hidden sm:inline font-medium max-w-[130px] truncate">{displayName}</span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-border bg-card p-2 shadow-elevated z-50">
                  <div className="px-3 py-2 border-b border-border mb-1">
                    <p className="text-sm font-semibold truncate">{displayName}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/app/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-muted transition-colors"
                  >
                    <Settings className="h-4 w-4 text-muted-foreground" />
                    Profile & Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-border bg-card px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium',
                    isActive
                      ? 'bg-lavender-100 text-lavender-700'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}

        {/* Active Page Outlet */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-10">
          <Outlet />
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-card/95 backdrop-blur-md py-1.5 px-2"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-medium',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )
              }
            >
              <item.icon className="h-4 w-4" />
              <span className="truncate max-w-[68px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
