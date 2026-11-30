/**
 * useOfflineSync & OfflineSyncProvider
 * ─────────────────────────────────────
 * Subscribes to web online/offline events + NetInfo, tracks pending queue count,
 * and auto-syncs pending transactions to Supabase when the device reconnects.
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import {
  getPendingQueue,
  incrementRetry,
  isDeviceOnline,
  removePendingItem,
} from '../lib/offline-queue';
import { useAuth } from '../lib/auth';

interface OfflineSyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  syncQueue: () => Promise<void>;
}

const OfflineSyncCtx = createContext<OfflineSyncState>({
  isOnline: true,
  isSyncing: false,
  pendingCount: 0,
  syncQueue: async () => {},
});

export function useOfflineSync(): OfflineSyncState {
  const { user } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();

  const [isOnline, setIsOnline] = useState(
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const isSyncingRef = useRef(false);

  const queueQuery = useQuery({
    queryKey: ['offline-queue', uid],
    enabled: !!uid,
    queryFn: async () => (uid ? getPendingQueue(uid) : []),
    staleTime: 0,
  });

  const pendingCount = queueQuery.data?.length ?? 0;

  /** Flush queue to Supabase */
  const syncQueue = useCallback(async () => {
    if (!uid || isSyncingRef.current) return;
    const online = await isDeviceOnline();
    if (!online) return;

    const queue = await getPendingQueue(uid);
    if (queue.length === 0) return;

    isSyncingRef.current = true;
    setIsSyncing(true);

    try {
      for (const item of queue) {
        try {
          const { mode, amount, description, occurred_on, goal_id } = item.payload;

          if (mode === 'saving') {
            if (!goal_id) {
              await removePendingItem(uid, item.id);
              continue;
            }
            const { error } = await supabase.from('savings_entries').insert({
              user_id: uid,
              goal_id,
              type: 'deposit',
              amount,
              note: description.trim() || null,
              occurred_on,
            });
            if (error) throw error;
          } else {
            const { error } = await supabase.from('transactions').insert({
              user_id: uid,
              type: mode,
              amount,
              description: description.trim(),
              occurred_on,
            });
            if (error) throw error;
          }

          await removePendingItem(uid, item.id);
        } catch {
          await incrementRetry(uid, item.id);
        }
      }

      await Promise.all([
        qc.invalidateQueries({ queryKey: ['offline-queue', uid] }),
        qc.invalidateQueries({ queryKey: ['dashboard', uid] }),
        qc.invalidateQueries({ queryKey: ['savings', uid] }),
      ]);
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [uid, qc]);

  useEffect(() => {
    if (!uid) return;

    // Attempt sync on mount if online
    void syncQueue();

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onUp = () => {
        setIsOnline(true);
        void syncQueue();
      };
      const onDown = () => setIsOnline(false);
      window.addEventListener('online', onUp);
      window.addEventListener('offline', onDown);
      return () => {
        window.removeEventListener('online', onUp);
        window.removeEventListener('offline', onDown);
      };
    }

    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(online);
      if (online) {
        void syncQueue();
      }
    });

    return () => unsubscribe();
  }, [uid, syncQueue]);

  return { isOnline, isSyncing, pendingCount, syncQueue };
}

export function OfflineSyncProvider({ children }: { children: React.ReactNode }) {
  const value = useOfflineSync();
  return <OfflineSyncCtx.Provider value={value}>{children}</OfflineSyncCtx.Provider>;
}

export function useOfflineSyncContext(): OfflineSyncState {
  return useContext(OfflineSyncCtx);
}
