/**
 * Offline Queue Manager
 * ─────────────────────
 * Persists pending transactions to AsyncStorage so they survive refresh,
 * tab-close, and app restart. When the device goes online, the caller
 * flushes the queue to Supabase via `syncQueue()`.
 */

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

/** Payload shape mirrors useDashboardData saveMutation payload */
export interface QueuePayload {
  mode: 'income' | 'expense' | 'saving';
  amount: number;
  description: string;
  occurred_on: string;
  goal_id?: string;
}

export interface QueueItem {
  id: string;          // local UUID
  uid: string;         // Supabase user id
  payload: QueuePayload;
  createdAt: string;   // ISO string
  retries: number;
}

function queueKey(uid: string) {
  return `karti_offline_queue_${uid}`;
}

/** Generate a simple UUID-v4 (crypto.randomUUID fallback for older WebViews) */
function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function getPendingQueue(uid: string): Promise<QueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(queueKey(uid));
    return raw ? (JSON.parse(raw) as QueueItem[]) : [];
  } catch {
    return [];
  }
}

export async function enqueueTransaction(
  uid: string,
  payload: QueuePayload,
): Promise<QueueItem> {
  const item: QueueItem = {
    id: uuid(),
    uid,
    payload,
    createdAt: new Date().toISOString(),
    retries: 0,
  };
  const existing = await getPendingQueue(uid);
  existing.push(item);
  await AsyncStorage.setItem(queueKey(uid), JSON.stringify(existing));
  return item;
}

export async function removePendingItem(uid: string, id: string): Promise<void> {
  const existing = await getPendingQueue(uid);
  const updated = existing.filter((i) => i.id !== id);
  await AsyncStorage.setItem(queueKey(uid), JSON.stringify(updated));
}

export async function incrementRetry(uid: string, id: string): Promise<void> {
  const existing = await getPendingQueue(uid);
  const updated = existing.map((i) =>
    i.id === id ? { ...i, retries: i.retries + 1 } : i,
  );
  // Drop items that have failed 3+ times (avoid infinite retry)
  const cleaned = updated.filter((i) => i.retries < 3);
  await AsyncStorage.setItem(queueKey(uid), JSON.stringify(cleaned));
}

export async function clearQueue(uid: string): Promise<void> {
  await AsyncStorage.removeItem(queueKey(uid));
}

/** Reliable online check across web & native */
export async function isDeviceOnline(): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    return navigator.onLine !== false;
  }
  const state = await NetInfo.fetch();
  return state.isConnected === true && state.isInternetReachable !== false;
}

function dashCacheKey(uid: string) {
  return `karti_dashboard_cache_${uid}`;
}

function savingsCacheKey(uid: string) {
  return `karti_savings_cache_${uid}`;
}

export async function cacheDashboardData<T>(uid: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(dashCacheKey(uid), JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export async function getCachedDashboardData<T>(uid: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(dashCacheKey(uid));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSavingsData<T>(uid: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(savingsCacheKey(uid), JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export async function getCachedSavingsData<T>(uid: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(savingsCacheKey(uid));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function clearOfflineData(uid: string): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(queueKey(uid)).catch(() => {}),
    AsyncStorage.removeItem(dashCacheKey(uid)).catch(() => {}),
    AsyncStorage.removeItem(savingsCacheKey(uid)).catch(() => {}),
  ]);
}
