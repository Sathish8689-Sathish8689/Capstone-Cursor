import { DatabaseSync, type StatementSync } from 'node:sqlite';

type OpenOptions = {
  readonly?: boolean;
  fileMustExist?: boolean;
  timeout?: number;
  verbose?: unknown;
  nativeBinding?: unknown;
};

/**
 * better-sqlite3-shaped constructor backed by the built-in `node:sqlite` module.
 * TypeORM's better-sqlite3 driver calls `new Driver(path, options)`, `pragma`, and `prepare`.
 */
export class NodeSqliteDatabase {
  private readonly db: DatabaseSync;

  constructor(filename: string, options: OpenOptions = {}) {
    if (options.fileMustExist) {
      throw new Error(
        'fileMustExist is not used. The application creates the SQLite file on startup.',
      );
    }

    const openOptions: {
      readOnly?: boolean;
      enableForeignKeyConstraints: boolean;
      timeout?: number;
    } = {
      readOnly: options.readonly === true,
      enableForeignKeyConstraints: true,
    };
    if (typeof options.timeout === 'number') {
      openOptions.timeout = options.timeout;
    }

    try {
      this.db = new DatabaseSync(filename, openOptions);
    } catch (error) {
      if (openOptions.timeout === undefined) {
        throw error;
      }
      delete openOptions.timeout;
      this.db = new DatabaseSync(filename, openOptions);
    }

    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec('PRAGMA busy_timeout = 10000');
    if (filename !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL');
    }
  }

  pragma(source: string): unknown {
    const statement = this.db.prepare(`PRAGMA ${source}`);
    try {
      return statement.all();
    } catch {
      statement.run();
      return [];
    }
  }

  prepare(sql: string): NodeSqliteStatement {
    return new NodeSqliteStatement(this.db.prepare(sql), sql);
  }

  exec(sql: string): void {
    this.db.exec(sql);
  }

  close(): void {
    this.db.close();
  }
}

class NodeSqliteStatement {
  constructor(
    private readonly statement: StatementSync,
    private readonly sql: string,
  ) {}

  /** TypeORM uses this to choose stmt.all() versus stmt.run(). */
  get reader(): boolean {
    const normalized = this.sql.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (/^\s*(select|pragma|explain)\b/i.test(normalized)) {
      return true;
    }
    return /^\s*with\b/i.test(normalized) && !/\b(insert|update|delete)\b/i.test(normalized);
  }

  all(...parameters: unknown[]): unknown[] {
    return this.statement.all(...this.normalize(parameters));
  }

  get(...parameters: unknown[]): unknown {
    return this.statement.get(...this.normalize(parameters));
  }

  run(...parameters: unknown[]): { changes: number; lastInsertRowid: number } {
    const result = this.statement.run(...this.normalize(parameters));
    return {
      changes: Number(result.changes),
      lastInsertRowid: Number(result.lastInsertRowid),
    };
  }

  private normalize(parameters: unknown[]): Array<string | number | bigint | null | Uint8Array> {
    return parameters.map((value) => {
      if (value === undefined || value === null) return null;
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') {
        return value;
      }
      if (value instanceof Uint8Array) return value;
      if (typeof value === 'boolean') return value ? 1 : 0;
      if (value instanceof Date) return value.toISOString();
      return String(value);
    });
  }
}
