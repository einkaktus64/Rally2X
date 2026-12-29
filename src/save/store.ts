import type { Tuning } from '../vehicle/carModel';

export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  bindings: Array<{ action: string; keyboard: string; padButton: number | null; padAxis: number | null }>;
  deadzone: number;
  preset: string;
  bestTime: number | null;
  ghost?: Array<{ t: number; x: number; z: number; arc: number }>;
  tuning?: Partial<Tuning>;
}

export function defaultSave(): SaveData {
  return { version: SAVE_VERSION, bindings: [], deadzone: 0.2, preset: 'medium', bestTime: null };
}

/** Migrate older saves forward; unknown versions are rejected. */
export function migrateSave(data: unknown): SaveData {
  if (!data || typeof data !== 'object') throw new Error('Save data is not an object');
  const d = data as Partial<SaveData>;
  if (typeof d.version !== 'number' || d.version > SAVE_VERSION) {
    throw new Error(`Unsupported save version: ${d.version}`);
  }
  return {
    version: SAVE_VERSION,
    bindings: Array.isArray(d.bindings) ? d.bindings : [],
    deadzone: typeof d.deadzone === 'number' ? d.deadzone : 0.2,
    preset: typeof d.preset === 'string' ? d.preset : 'medium',
    bestTime: typeof d.bestTime === 'number' ? d.bestTime : null,
    ghost: Array.isArray(d.ghost) ? d.ghost : undefined,
    tuning: d.tuning && typeof d.tuning === 'object' ? (d.tuning as Partial<Tuning>) : undefined,
  };
}

export function exportSave(data: SaveData): string {
  return JSON.stringify(data);
}

export function importSave(text: string): SaveData {
  return migrateSave(JSON.parse(text));
}

/** IndexedDB wrapper (versioned, single store). Falls back to memory if unavailable. */
export class SaveStore {
  private memory: SaveData | null = null;

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('rally2x', SAVE_VERSION);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('save')) db.createObjectStore('save');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async load(): Promise<SaveData> {
    if (typeof indexedDB === 'undefined') return defaultSave();
    try {
      const db = await this.openDb();
      return await new Promise<SaveData>((resolve) => {
        try {
          const tx = db.transaction('save', 'readonly');
          const get = tx.objectStore('save').get('main');
          get.onsuccess = () => resolve(get.result ? migrateSave(get.result) : defaultSave());
          get.onerror = () => resolve(defaultSave());
        } catch {
          resolve(defaultSave());
        }
      });
    } catch {
      return this.memory ?? defaultSave();
    }
  }

  async save(data: SaveData): Promise<void> {
    this.memory = data;
    if (typeof indexedDB === 'undefined') return;
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction('save', 'readwrite');
          tx.objectStore('save').put(data, 'main');
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch { /* memory fallback kept */ }
  }
}
