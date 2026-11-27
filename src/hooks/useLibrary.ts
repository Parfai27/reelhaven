'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * My List + Continue Watching, kept in this browser only (no account).
 * One shared store, so the navbar count, cards and pages always agree,
 * and other tabs update through the `storage` event.
 */

export interface WatchProgress {
  mediaId: number;
  slug: string;
  title: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseYear: number;
  season?: number;
  episode?: number;
  timestamp: number;
  duration: number;
  percentage: number;
  updatedAt: number;
}

const LIST_KEY = 'rh_my_list';
const PROGRESS_KEY = 'rh_continue_watching';
const FOLLOW_KEY = 'rh_following';

type Snapshot = { list: number[]; progress: Record<number, WatchProgress>; follows: number[] };

const EMPTY: Snapshot = { list: [], progress: {}, follows: [] };
let snapshot: Snapshot = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read(): Snapshot {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY) || '[]');
    const progress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    const follows = JSON.parse(localStorage.getItem(FOLLOW_KEY) || '[]');
    return {
      list: Array.isArray(list) ? list.filter((n) => Number.isInteger(n)) : [],
      progress: progress && typeof progress === 'object' ? progress : {},
      follows: Array.isArray(follows) ? follows.filter((n) => Number.isInteger(n)) : [],
    };
  } catch {
    return EMPTY;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function write(next: Snapshot) {
  snapshot = next;
  localStorage.setItem(LIST_KEY, JSON.stringify(next.list));
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(next.progress));
  localStorage.setItem(FOLLOW_KEY, JSON.stringify(next.follows));
  emit();
}

function subscribe(listener: () => void) {
  if (!loaded) {
    snapshot = read();
    loaded = true;
  }
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LIST_KEY || e.key === PROGRESS_KEY || e.key === FOLLOW_KEY) {
      snapshot = read();
      emit();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => EMPTY;

export function useLibrary() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const isSaved = useCallback((id: number) => state.list.includes(id), [state.list]);

  const toggleSaved = useCallback((id: number) => {
    const has = snapshot.list.includes(id);
    write({
      ...snapshot,
      list: has ? snapshot.list.filter((x) => x !== id) : [id, ...snapshot.list],
    });
    return !has;
  }, []);

  const isFollowing = useCallback((id: number) => state.follows.includes(id), [state.follows]);

  const toggleFollow = useCallback((id: number) => {
    const has = snapshot.follows.includes(id);
    write({ ...snapshot, follows: has ? snapshot.follows.filter((x) => x !== id) : [id, ...snapshot.follows] });
    return !has;
  }, []);

  const clearList = useCallback(() => write({ ...snapshot, list: [] }), []);

  const saveProgress = useCallback((entry: WatchProgress) => {
    write({ ...snapshot, progress: { ...snapshot.progress, [entry.mediaId]: entry } });
  }, []);

  const removeProgress = useCallback((mediaId: number) => {
    const next = { ...snapshot.progress };
    delete next[mediaId];
    write({ ...snapshot, progress: next });
  }, []);

  const clearProgress = useCallback(() => write({ ...snapshot, progress: {} }), []);

  const shareUrl = useCallback(
    () => `${window.location.origin}/my-list?ids=${snapshot.list.join(',')}`,
    []
  );

  const continueWatching = Object.values(state.progress)
    .filter((p) => p.percentage < 97)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return {
    list: state.list,
    isSaved,
    toggleSaved,
    clearList,
    follows: state.follows,
    isFollowing,
    toggleFollow,
    progress: state.progress,
    continueWatching,
    saveProgress,
    removeProgress,
    clearProgress,
    shareUrl,
  };
}
