'use client';

import { useSyncExternalStore } from 'react';
import { getModelById } from '@/lib/models/catalog';
import {
  DEFAULT_WORKLOAD_LINES,
  WORKLOAD_STORAGE_KEY,
  type EditableWorkloadLine,
  type PersistedWorkloadState,
} from './WorkloadDefaults';

const SERVER_SNAPSHOT: PersistedWorkloadState = {
  description: '',
  lines: DEFAULT_WORKLOAD_LINES,
  needsReview: false,
};

let cachedState: PersistedWorkloadState = SERVER_SNAPSHOT;
let hasLoadedFromStorage = false;
const listeners = new Set<() => void>();

function sanitizeLines(rawLines: unknown): EditableWorkloadLine[] {
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    return DEFAULT_WORKLOAD_LINES;
  }
  const valid = rawLines.filter((item): item is EditableWorkloadLine => {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Partial<EditableWorkloadLine>;
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.modelId === 'string' &&
      Boolean(getModelById(candidate.modelId)) &&
      typeof candidate.requestsPerMonth === 'number' &&
      typeof candidate.avgInputTokens === 'number' &&
      typeof candidate.avgOutputTokens === 'number'
    );
  });
  return valid.length > 0 ? valid : DEFAULT_WORKLOAD_LINES;
}

function readFromStorage(): PersistedWorkloadState {
  if (typeof window === 'undefined') {
    return SERVER_SNAPSHOT;
  }
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) return SERVER_SNAPSHOT;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkloadState>;
    return {
      description: typeof parsed.description === 'string' ? parsed.description : '',
      lines: sanitizeLines(parsed.lines),
      needsReview: typeof parsed.needsReview === 'boolean' ? parsed.needsReview : false,
    };
  } catch {
    return SERVER_SNAPSHOT;
  }
}

function getClientSnapshot(): PersistedWorkloadState {
  if (!hasLoadedFromStorage) {
    hasLoadedFromStorage = true;
    cachedState = readFromStorage();
  }
  return cachedState;
}

function getServerSnapshot(): PersistedWorkloadState {
  return SERVER_SNAPSHOT;
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  function handleStorageEvent(event: StorageEvent) {
    if (event.key === WORKLOAD_STORAGE_KEY) {
      cachedState = readFromStorage();
      emitChange();
    }
  }

  window.addEventListener('storage', handleStorageEvent);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', handleStorageEvent);
  };
}

export function updatePersistedWorkload(
  updater: (prev: PersistedWorkloadState) => PersistedWorkloadState
): void {
  const current = getClientSnapshot();
  const next = updater(current);
  cachedState = next;
  hasLoadedFromStorage = true;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy-mode failures.
    }
  }

  emitChange();
}

export function usePersistedWorkload(): {
  state: PersistedWorkloadState;
  hydrated: boolean;
} {
  const state = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return { state, hydrated };
}
