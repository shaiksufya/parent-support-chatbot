import initSqlJs from 'sql.js';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const dbPath = join(__dirname, 'database.sqlite');

// Wrapper to match better-sqlite3 style API
function createDbWrapper(sqlDb) {
  return {
    prepare(sql) {
      const stmt = sqlDb.prepare(sql);
      return {
        get(...args) {
          try {
            if (args && args.length > 0) stmt.bind(args);
            if (stmt.step()) return stmt.getAsObject();
            return undefined;
          } finally {
            stmt.reset();
          }
        },
        run(...args) {
          stmt.reset();
          if (args && args.length > 0) stmt.bind(args);
          stmt.step();
          return { changes: sqlDb.getRowsModified(), lastInsertRowid: sqlDb.exec("SELECT last_insert_rowid()")[0]?.values[0]?.[0] };
        },
        all(...args) {
          try {
            if (args && args.length > 0) stmt.bind(args);
            const rows = [];
            while (stmt.step()) rows.push(stmt.getAsObject());
            return rows;
          } finally {
            stmt.reset();
          }
        }
      };
    },
    exec(sql) {
      sqlDb.exec(sql);
    },
    pragma(setting) {
      sqlDb.run(`PRAGMA ${setting}`);
    }
  };
}

let _db = null;

export async function initDb() {
  if (_db) return _db;
  const SQL = await initSqlJs({
    locateFile: (file) => join(__dirname, 'node_modules', 'sql.js', 'dist', file)
  });

  let sqlDb;
  if (existsSync(dbPath)) {
    const buffer = readFileSync(dbPath);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  sqlDb.run("PRAGMA foreign_keys = ON");
  _db = createDbWrapper(sqlDb);
  _db._save = () => {
    try {
      const data = sqlDb.export();
      const buffer = Buffer.from(data);
      writeFileSync(dbPath, buffer);
    } catch (e) {
      console.error('Could not save database:', e.message);
    }
  };
  return _db;
}

export function getDb() {
  if (!_db) throw new Error('Database not initialized. Call initDb() first.');
  return _db;
}
