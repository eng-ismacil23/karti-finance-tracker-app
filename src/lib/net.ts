import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      setOnline(navigator.onLine);
      const onUp = () => setOnline(true);
      const onDown = () => setOnline(false);
      window.addEventListener('online', onUp);
      window.addEventListener('offline', onDown);
      return () => {
        window.removeEventListener('online', onUp);
        window.removeEventListener('offline', onDown);
      };
    }

    const unsub = NetInfo.addEventListener((state) => {
      const reachable = state.isConnected !== false && state.isInternetReachable !== false;
      setOnline(reachable);
    });
    return () => unsub();
  }, []);

  return online;
}

export function isNetworkError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const e = err as { name?: string; status?: number; message?: string };
  if (e.name === 'AuthRetryableFetchError' || e.status === 0) return true;
  const msg = (e.message ?? '').toLowerCase();
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out/.test(
    msg,
  );
}

export function errText(
  err: unknown,
  t: (k: string) => string,
): string {
  if (isNetworkError(err)) return t('err.offline');
  if (err && typeof err === 'object') {
    const e = err as { code?: string; message?: string };
    if (e.code) {
      const mapped = t(`err.${e.code}`);
      if (mapped !== `err.${e.code}`) return mapped;
    }
    if (e.message) {
      if (e.message.includes('Insufficient savings balance')) return t('sv.err.insufficient');
      return e.message;
    }
  }
  return t('err.generic');
}
