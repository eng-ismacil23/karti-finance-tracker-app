import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import NetInfo from '@react-native-community/netinfo';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { isNetworkError } from './net';
import { clearOfflineData } from './offline-queue';
import type { Database } from '../types/database';

export type Profile = Database['public']['Tables']['profiles']['Row'];

interface AuthCtx {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  disabled: boolean;
  netError: boolean;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<{ error: { code?: string; message?: string } | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ error: { code?: string; message?: string } | null; needsConfirm: boolean }>;
  signOut: (localOnly?: boolean) => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: { code?: string; message?: string } | null }>;
  updatePassword: (password: string) => Promise<{ error: { code?: string; message?: string } | null }>;
  retry: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);
const CACHE_PREFIX = 'karti_profile_';

function getRedirectUrl(): string {
  // On web: use EXPO_PUBLIC_APP_URL (production domain) if set, else current origin.
  // This prevents localhost links in emails when deployed.
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const appUrl = (process.env.EXPO_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
    if (appUrl && !appUrl.includes('localhost') && !appUrl.includes('127.0.0.1')) {
      return `${appUrl}/auth/callback`;
    }
    return `${window.location.origin}/auth/callback`;
  }
  return Linking.createURL('/auth/callback');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profUid, setProfUid] = useState<string | null>(null);
  const [disabled, setDisabled] = useState(false);
  const [sessionNetErr, setSessionNetErr] = useState(false);
  const [profileNetErr, setProfileNetErr] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadProfile = useCallback(async (uid: string) => {
    let attempt = 0;
    const maxAttempts = 3;

    while (attempt < maxAttempts) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();

      if (!mounted.current) return;

      if (error) {
        if (isNetworkError(error)) {
          try {
            const cachedRaw = await AsyncStorage.getItem(`${CACHE_PREFIX}${uid}`);
            if (cachedRaw) {
              const cached = JSON.parse(cachedRaw) as Profile;
              if (!cached.deleted_at) {
                setProfile(cached);
                setProfUid(uid);
                setProfileNetErr(true);
                setDisabled(false);
                return;
              }
            }
          } catch {
            // ignore cache parse error
          }
          setProfileNetErr(true);
          setProfUid(uid);
          return;
        }
        setProfileNetErr(false);
        setProfUid(uid);
        return;
      }

      if (!data) {
        // Trigger lag on brand-new signup: retry with 500ms backoff
        attempt += 1;
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        await AsyncStorage.removeItem(`${CACHE_PREFIX}${uid}`).catch(() => {});
        setProfile(null);
        setDisabled(true);
        setProfUid(uid);
        await supabase.auth.signOut().catch(() => {});
        return;
      }

      if (data.deleted_at) {
        await AsyncStorage.removeItem(`${CACHE_PREFIX}${uid}`).catch(() => {});
        setProfile(null);
        setDisabled(true);
        setProfUid(uid);
        await supabase.auth.signOut().catch(() => {});
        return;
      }

      await AsyncStorage.setItem(`${CACHE_PREFIX}${uid}`, JSON.stringify(data)).catch(() => {});
      setProfile(data);
      setProfUid(uid);
      setDisabled(false);
      setProfileNetErr(false);
      return;
    }
  }, []);

  const initSession = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (!mounted.current) return;
      if (error && isNetworkError(error)) {
        setSessionNetErr(true);
        setAuthReady(true);
        return;
      }
      setSession(data.session ?? null);
      setSessionNetErr(false);
      setAuthReady(true);
      if (data.session?.user?.id) {
        await loadProfile(data.session.user.id);
      } else {
        setProfile(null);
        setProfUid(null);
      }
    } catch (e) {
      if (isNetworkError(e)) {
        setSessionNetErr(true);
      }
      setAuthReady(true);
    }
  }, [loadProfile]);

  useEffect(() => {
    void initSession();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted.current) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        const uid = nextSession.user.id;
        // Never await Supabase calls synchronously inside onAuthStateChange
        setTimeout(() => {
          void loadProfile(uid);
        }, 0);
      } else {
        setProfile(null);
        setProfUid(null);
        setProfileNetErr(false);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [initSession, loadProfile]);

  const uid = session?.user?.id ?? null;
  const blocked = sessionNetErr || profileNetErr;

  // Retry every 5s while blocked by network error
  useEffect(() => {
    if (!blocked) return;
    const timer = setInterval(() => {
      if (sessionNetErr) {
        void initSession();
      } else if (uid) {
        void loadProfile(uid);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [blocked, sessionNetErr, uid, initSession, loadProfile]);

  // Reload profile when network comes back online
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onOnline = () => {
        if (sessionNetErr) void initSession();
        else if (uid) void loadProfile(uid);
      };
      window.addEventListener('online', onOnline);
      return () => window.removeEventListener('online', onOnline);
    }
    const unsub = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        if (sessionNetErr) void initSession();
        else if (uid && profileNetErr) void loadProfile(uid);
      }
    });
    return () => unsub();
  }, [sessionNetErr, profileNetErr, uid, initSession, loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    setDisabled(false);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    return { error: error ? { code: error.code, message: error.message } : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName.trim().slice(0, 100) },
        emailRedirectTo: getRedirectUrl(),
      },
    });
    if (error) {
      return { error: { code: error.code, message: error.message }, needsConfirm: false };
    }
    const needsConfirm = !data.session;
    return { error: null, needsConfirm };
  }, []);

  const signOut = useCallback(
    async (localOnly = false) => {
      if (uid) {
        await AsyncStorage.removeItem(`${CACHE_PREFIX}${uid}`).catch(() => {});
        await clearOfflineData(uid).catch(() => {});
      }
      setProfile(null);
      setProfUid(null);
      setProfileNetErr(false);
      setSessionNetErr(false);
      await supabase.auth.signOut(localOnly ? { scope: 'local' } : undefined).catch(() => {});
    },
    [uid],
  );

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getRedirectUrl(),
    });
    return { error: error ? { code: error.code, message: error.message } : null };
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? { code: error.code, message: error.message } : null };
  }, []);

  const retry = useCallback(async () => {
    if (sessionNetErr) await initSession();
    else if (uid) await loadProfile(uid);
  }, [sessionNetErr, uid, initSession, loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (uid) await loadProfile(uid);
  }, [uid, loadProfile]);

  const loading = !authReady || (!!uid && profUid !== uid);
  const isAdmin = profile?.role === 'admin' && !profile?.deleted_at;

  return (
    <Ctx.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        disabled,
        netError: sessionNetErr || (profileNetErr && !profile),
        isAdmin,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updatePassword,
        retry,
        refreshProfile,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
