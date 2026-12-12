import type { SavedSignalRule } from '../engine/simulation';

export interface IncidentRecord {
  id: string;
  cityId: string;
  simTimeSec: number;
  cause: string;
  createdAt: string;
}

export interface CityScoreRecord {
  cityId: string;
  bestScore: number;
  bestExited: number;
  updatedAt: string;
}

export interface StorageAdapter {
  init(): Promise<string>;
  getEngineLabel(): string;
  saveSignalRules(cityId: string, rules: SavedSignalRule[]): Promise<void>;
  loadSignalRules(cityId: string): Promise<SavedSignalRule[] | null>;
  saveCityScore(cityId: string, score: number, exited: number): Promise<void>;
  getCityScores(): Promise<CityScoreRecord[]>;
  logIncident(cityId: string, id: string, simTimeSec: number, cause: string): Promise<void>;
  getRecentIncidents(cityId: string, limit?: number): Promise<IncidentRecord[]>;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS intersection_rules (
  city_id TEXT PRIMARY KEY,
  rules_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS city_scores (
  city_id TEXT PRIMARY KEY,
  best_score INTEGER NOT NULL,
  best_exited INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS incident_log (
  id TEXT PRIMARY KEY,
  city_id TEXT NOT NULL,
  sim_time_sec REAL NOT NULL,
  cause TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

const LS_FALLBACK_KEY = 'trappik_sqlite_fallback_v1';

interface FallbackBlob {
  rules: Record<string, SavedSignalRule[]>;
  scores: Record<string, CityScoreRecord>;
  incidents: IncidentRecord[];
}

function readFallback(): FallbackBlob {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) return JSON.parse(raw) as FallbackBlob;
  } catch {
    // ignore storage errors
  }
  return { rules: {}, scores: {}, incidents: [] };
}

function writeFallback(blob: FallbackBlob): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(blob));
  } catch {
    // ignore storage errors
  }
}

function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Native desktop SQLite adapter powered by Tauri v2 + bundled `rusqlite`.
 * Stores data natively on disk in `trap-pik.db` inside the OS app data directory
 * on both macOS and Windows.
 */
class TauriSqliteAdapter implements StorageAdapter {
  private engineLabel = 'Initializing Native SQLite…';
  private initPromise: Promise<string> | null = null;
  private invokeFn: (<T>(cmd: string, args?: Record<string, unknown>) => Promise<T>) | null = null;

  public getEngineLabel(): string {
    return this.engineLabel;
  }

  public async init(): Promise<string> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<string> {
    const { invoke } = await import('@tauri-apps/api/core');
    this.invokeFn = invoke;
    this.engineLabel = 'Native SQLite (Desktop)';
    return this.engineLabel;
  }

  private async execSql(sql: string, params: unknown[] = []): Promise<void> {
    if (!this.invokeFn) await this.init();
    await this.invokeFn!('db_execute', { sql, params });
  }

  private async querySql<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    if (!this.invokeFn) await this.init();
    return await this.invokeFn!<T[]>('db_query', { sql, params });
  }

  public async saveSignalRules(cityId: string, rules: SavedSignalRule[]): Promise<void> {
    const now = new Date().toISOString();
    await this.execSql(
      `INSERT OR REPLACE INTO intersection_rules (city_id, rules_json, updated_at) VALUES (?1, ?2, ?3)`,
      [cityId, JSON.stringify(rules), now]
    );
  }

  public async loadSignalRules(cityId: string): Promise<SavedSignalRule[] | null> {
    const rows = await this.querySql<{ rules_json: string }>(
      `SELECT rules_json FROM intersection_rules WHERE city_id = ?1`,
      [cityId]
    );
    if (rows.length > 0) {
      return JSON.parse(rows[0].rules_json) as SavedSignalRule[];
    }
    return null;
  }

  public async saveCityScore(cityId: string, score: number, exited: number): Promise<void> {
    const now = new Date().toISOString();
    const existing = (await this.getCityScores()).find((s) => s.cityId === cityId);
    const bestScore = Math.max(score, existing?.bestScore ?? 0);
    const bestExited = Math.max(exited, existing?.bestExited ?? 0);

    await this.execSql(
      `INSERT OR REPLACE INTO city_scores (city_id, best_score, best_exited, updated_at) VALUES (?1, ?2, ?3, ?4)`,
      [cityId, bestScore, bestExited, now]
    );
  }

  public async getCityScores(): Promise<CityScoreRecord[]> {
    const rows = await this.querySql<{
      city_id: string;
      best_score: number;
      best_exited: number;
      updated_at: string;
    }>(`SELECT city_id, best_score, best_exited, updated_at FROM city_scores`);
    return rows.map((r) => ({
      cityId: r.city_id,
      bestScore: r.best_score,
      bestExited: r.best_exited,
      updatedAt: r.updated_at,
    }));
  }

  public async logIncident(
    cityId: string,
    id: string,
    simTimeSec: number,
    cause: string
  ): Promise<void> {
    const now = new Date().toISOString();
    const uid = `${cityId}_${id}_${Date.now()}`;
    await this.execSql(
      `INSERT OR REPLACE INTO incident_log (id, city_id, sim_time_sec, cause, created_at) VALUES (?1, ?2, ?3, ?4, ?5)`,
      [uid, cityId, simTimeSec, cause, now]
    );
  }

  public async getRecentIncidents(cityId: string, limit = 8): Promise<IncidentRecord[]> {
    const rows = await this.querySql<{
      id: string;
      city_id: string;
      sim_time_sec: number;
      cause: string;
      created_at: string;
    }>(
      `SELECT id, city_id, sim_time_sec, cause, created_at FROM incident_log WHERE city_id = ?1 ORDER BY created_at DESC LIMIT ?2`,
      [cityId, limit]
    );
    return rows.map((r) => ({
      id: r.id,
      cityId: r.city_id,
      simTimeSec: r.sim_time_sec,
      cause: r.cause,
      createdAt: r.created_at,
    }));
  }
}

/**
 * Web SQLite adapter using @sqlite.org/sqlite-wasm (OPFS when available,
 * or in-memory SQLite + localStorage mirror fallback).
 */
class WebSqliteAdapter implements StorageAdapter {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private db: any = null;
  private engineLabel = 'Initializing SQLite…';
  private useFallbackStore = false;
  private initPromise: Promise<string> | null = null;

  public getEngineLabel(): string {
    return this.engineLabel;
  }

  public async init(): Promise<string> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<string> {
    try {
      const sqlite3InitModule = (await import('@sqlite.org/sqlite-wasm')).default;
      const sqlite3 = await sqlite3InitModule({
        print: () => {},
        printErr: () => {},
      });

      if ('opfs' in sqlite3 && typeof sqlite3.oo1?.OpfsDb === 'function') {
        try {
          this.db = new sqlite3.oo1.OpfsDb('/trap-pik.sqlite3');
          this.engineLabel = 'SQLite WASM (OPFS)';
        } catch {
          this.db = new sqlite3.oo1.DB('/trap-pik.sqlite3', 'ct');
          this.engineLabel = 'SQLite WASM (Memory+LS)';
          this.useFallbackStore = true;
        }
      } else {
        this.db = new sqlite3.oo1.DB('/trap-pik.sqlite3', 'ct');
        this.engineLabel = 'SQLite WASM (Memory+LS)';
        this.useFallbackStore = true;
      }

      this.db.exec(SCHEMA_SQL);

      if (this.useFallbackStore) {
        const blob = readFallback();
        for (const [cid, rules] of Object.entries(blob.rules)) {
          this.db.exec({
            sql: `INSERT OR REPLACE INTO intersection_rules (city_id, rules_json, updated_at) VALUES (?, ?, ?)`,
            bind: [cid, JSON.stringify(rules), new Date().toISOString()],
          });
        }
        for (const sc of Object.values(blob.scores)) {
          this.db.exec({
            sql: `INSERT OR REPLACE INTO city_scores (city_id, best_score, best_exited, updated_at) VALUES (?, ?, ?, ?)`,
            bind: [sc.cityId, sc.bestScore, sc.bestExited, sc.updatedAt],
          });
        }
        for (const inc of blob.incidents) {
          this.db.exec({
            sql: `INSERT OR IGNORE INTO incident_log (id, city_id, sim_time_sec, cause, created_at) VALUES (?, ?, ?, ?, ?)`,
            bind: [inc.id, inc.cityId, inc.simTimeSec, inc.cause, inc.createdAt],
          });
        }
      }
    } catch {
      this.db = null;
      this.useFallbackStore = true;
      this.engineLabel = 'Local Storage (Fallback)';
    }

    return this.engineLabel;
  }

  public async saveSignalRules(cityId: string, rules: SavedSignalRule[]): Promise<void> {
    const now = new Date().toISOString();
    if (this.db) {
      this.db.exec({
        sql: `INSERT OR REPLACE INTO intersection_rules (city_id, rules_json, updated_at) VALUES (?, ?, ?)`,
        bind: [cityId, JSON.stringify(rules), now],
      });
    }
    if (this.useFallbackStore || !this.db) {
      const blob = readFallback();
      blob.rules[cityId] = rules;
      writeFallback(blob);
    }
  }

  public async loadSignalRules(cityId: string): Promise<SavedSignalRule[] | null> {
    if (this.db) {
      const rows: { rules_json: string }[] = [];
      this.db.exec({
        sql: `SELECT rules_json FROM intersection_rules WHERE city_id = ?`,
        bind: [cityId],
        rowMode: 'object',
        resultRows: rows,
      });
      if (rows.length > 0) {
        return JSON.parse(rows[0].rules_json) as SavedSignalRule[];
      }
      return null;
    }
    const blob = readFallback();
    return blob.rules[cityId] ?? null;
  }

  public async saveCityScore(cityId: string, score: number, exited: number): Promise<void> {
    const now = new Date().toISOString();
    const existing = (await this.getCityScores()).find((s) => s.cityId === cityId);
    const bestScore = Math.max(score, existing?.bestScore ?? 0);
    const bestExited = Math.max(exited, existing?.bestExited ?? 0);

    if (this.db) {
      this.db.exec({
        sql: `INSERT OR REPLACE INTO city_scores (city_id, best_score, best_exited, updated_at) VALUES (?, ?, ?, ?)`,
        bind: [cityId, bestScore, bestExited, now],
      });
    }
    if (this.useFallbackStore || !this.db) {
      const blob = readFallback();
      blob.scores[cityId] = { cityId, bestScore, bestExited, updatedAt: now };
      writeFallback(blob);
    }
  }

  public async getCityScores(): Promise<CityScoreRecord[]> {
    if (this.db) {
      const rows: {
        city_id: string;
        best_score: number;
        best_exited: number;
        updated_at: string;
      }[] = [];
      this.db.exec({
        sql: `SELECT city_id, best_score, best_exited, updated_at FROM city_scores`,
        rowMode: 'object',
        resultRows: rows,
      });
      return rows.map((r) => ({
        cityId: r.city_id,
        bestScore: r.best_score,
        bestExited: r.best_exited,
        updatedAt: r.updated_at,
      }));
    }
    return Object.values(readFallback().scores);
  }

  public async logIncident(
    cityId: string,
    id: string,
    simTimeSec: number,
    cause: string
  ): Promise<void> {
    const now = new Date().toISOString();
    const uid = `${cityId}_${id}_${Date.now()}`;
    if (this.db) {
      this.db.exec({
        sql: `INSERT OR REPLACE INTO incident_log (id, city_id, sim_time_sec, cause, created_at) VALUES (?, ?, ?, ?, ?)`,
        bind: [uid, cityId, simTimeSec, cause, now],
      });
    }
    if (this.useFallbackStore || !this.db) {
      const blob = readFallback();
      blob.incidents.unshift({ id: uid, cityId, simTimeSec, cause, createdAt: now });
      blob.incidents = blob.incidents.slice(0, 40);
      writeFallback(blob);
    }
  }

  public async getRecentIncidents(cityId: string, limit = 8): Promise<IncidentRecord[]> {
    if (this.db) {
      const rows: {
        id: string;
        city_id: string;
        sim_time_sec: number;
        cause: string;
        created_at: string;
      }[] = [];
      this.db.exec({
        sql: `SELECT id, city_id, sim_time_sec, cause, created_at FROM incident_log WHERE city_id = ? ORDER BY created_at DESC LIMIT ?`,
        bind: [cityId, limit],
        rowMode: 'object',
        resultRows: rows,
      });
      return rows.map((r) => ({
        id: r.id,
        cityId: r.city_id,
        simTimeSec: r.sim_time_sec,
        cause: r.cause,
        createdAt: r.created_at,
      }));
    }
    return readFallback()
      .incidents.filter((i) => i.cityId === cityId)
      .slice(0, limit);
  }
}

export const db: StorageAdapter = isTauriDesktop()
  ? new TauriSqliteAdapter()
  : new WebSqliteAdapter();
