import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { unlockedKeyStore } from '@/lib/unlockedKeys';
import { fetchPreferences, fetchProfile, updatePreferences } from '@/services/profileService';
import type { ColorMode, Profile, ThemeName, UserPreferences } from '@/types/wellnest';

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  preferences: UserPreferences | null;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setThemePreference: (theme: ThemeName, colorMode: ColorMode) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function applyThemeToDocument(theme: ThemeName, colorMode: ColorMode) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  if (colorMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);

  const loadAccountMetadata = useCallback(async (userId: string) => {
    try {
      const [prof, prefs] = await Promise.all([fetchProfile(userId), fetchPreferences(userId)]);
      setProfile(prof);
      setPreferences(prefs);
      if (prefs) {
        applyThemeToDocument(prefs.theme, prefs.color_mode);
      }
    } catch {
      // Tables may not be migrated yet in a brand-new Supabase project; keep app resilient.
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.user) {
        loadAccountMetadata(data.session.user.id).finally(() => {
          if (active) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        loadAccountMetadata(nextSession.user.id);
      } else {
        setProfile(null);
        setPreferences(null);
        unlockedKeyStore.clearAll();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAccountMetadata]);

  // Automatic file-lock inactivity sweep
  useEffect(() => {
    const minutes = preferences?.auto_lock_minutes ?? 5;
    if (minutes <= 0) return;
    const timer = window.setInterval(() => {
      unlockedKeyStore.sweepExpired(minutes);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [preferences?.auto_lock_minutes]);

  const signOut = useCallback(async () => {
    unlockedKeyStore.clearAll();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setPreferences(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadAccountMetadata(session.user.id);
    }
  }, [session?.user, loadAccountMetadata]);

  const setThemePreference = useCallback(
    async (theme: ThemeName, colorMode: ColorMode) => {
      applyThemeToDocument(theme, colorMode);
      if (session?.user && isSupabaseConfigured) {
        const updated = await updatePreferences(session.user.id, { theme, color_mode: colorMode });
        setPreferences(updated);
      }
    },
    [session?.user]
  );

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        loading,
        session,
        user: session?.user ?? null,
        profile,
        preferences,
        signOut,
        refreshProfile,
        setThemePreference,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
