import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import type { SchoolDatabaseSnapshot } from '../types/school';

const IDB_NAME = 'ris_demo_erp_v1';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'active_snapshot';
const FALLBACK_KEY = 'ris_demo_snapshot_fallback_v1';

const clientRateBuckets = new Map<string, number>();

export function assertClientRateLimit(actionKey: string, minIntervalMs = 800): void {
  const now = Date.now();
  const prev = clientRateBuckets.get(actionKey) ?? 0;
  if (now - prev < minIntervalMs) {
    throw new Error('Please wait a moment before repeating this action.');
  }
  clientRateBuckets.set(actionKey, now);
}

function cloneSnapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function mergeWithVerifiedDefaults(
  partial: Partial<SchoolDatabaseSnapshot> | null | undefined
): SchoolDatabaseSnapshot {
  const base = cloneSnapshot(INITIAL_SCHOOL_DATA);
  if (!partial) return base;
  return {
    ...base,
    ...partial,
    settings: partial.settings ? { ...base.settings, ...partial.settings } : base.settings,
    principal: partial.principal ? { ...base.principal, ...partial.principal } : base.principal,
    principalPermissions: partial.principalPermissions
      ? { ...base.principalPermissions, ...partial.principalPermissions }
      : base.principalPermissions,
    timetableConstraints: partial.timetableConstraints
      ? { ...base.timetableConstraints, ...partial.timetableConstraints }
      : base.timetableConstraints,
    messagingGateway: partial.messagingGateway
      ? { ...base.messagingGateway, ...partial.messagingGateway }
      : base.messagingGateway,
  };
}

function openDemoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open demo database'));
  });
}

export async function loadDemoSnapshot(): Promise<SchoolDatabaseSnapshot> {
  try {
    const db = await openDemoDb();
    const record = await new Promise<Partial<SchoolDatabaseSnapshot> | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => resolve(req.result as Partial<SchoolDatabaseSnapshot> | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    if (record) {
      return mergeWithVerifiedDefaults(record);
    }
  } catch {
    // Fall back to localStorage below
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        return mergeWithVerifiedDefaults(JSON.parse(raw) as Partial<SchoolDatabaseSnapshot>);
      }
    } catch {
      // Ignore parse/quota error
    }
  }

  return cloneSnapshot(INITIAL_SCHOOL_DATA);
}

export async function saveDemoSnapshot(snapshot: SchoolDatabaseSnapshot): Promise<void> {
  try {
    const db = await openDemoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).put(snapshot, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return;
  } catch {
    // Fallback to localStorage if IndexedDB is unavailable
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota exceeded
    }
  }
}

export async function resetDemoSnapshot(): Promise<SchoolDatabaseSnapshot> {
  const fresh = cloneSnapshot(INITIAL_SCHOOL_DATA);
  try {
    const db = await openDemoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).delete(IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Ignore IDB failure
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FALLBACK_KEY);
      window.localStorage.removeItem('ris_cms_content_v2');
    } catch {
      // Ignore
    }
  }

  await saveDemoSnapshot(fresh);
  return fresh;
}
