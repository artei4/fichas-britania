// Banco de dados com duas opções:
// - DATABASE_URL definida (Vercel + Neon Postgres): usa Postgres.
// - Sem DATABASE_URL (rodando no computador): usa SQLite nativo do Node 22+, em data/britania.db.
// As consultas usam "?" como marcador; para o Postgres ele vira $1, $2...
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const PG = !!process.env.DATABASE_URL;

const SCHEMA_SQLITE = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  master_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('livre','fechada')),
  map_path TEXT,
  grid_size INTEGER NOT NULL DEFAULT 50,
  show_grid INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS table_members (
  table_id INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id INTEGER REFERENCES characters(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('member','pending','invited')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (table_id, user_id)
);
CREATE TABLE IF NOT EXISTS tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id INTEGER REFERENCES characters(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#c0392b',
  image_path TEXT,
  x REAL NOT NULL DEFAULT 100,
  y REAL NOT NULL DEFAULT 100,
  size REAL NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS character_shares (
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (character_id, user_id)
);
CREATE TABLE IF NOT EXISTS catalogo_restrito (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS catalogo_acesso (
  carac_id TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (carac_id, user_id)
);
CREATE TABLE IF NOT EXISTS rolls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  who TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT NOT NULL,
  total INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

// Alterações em bancos já existentes.
const MIGRATIONS = [
  'ALTER TABLE users ADD COLUMN email TEXT',
  'CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email))',
  'ALTER TABLE users ADD COLUMN ve_bencaos INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE character_shares ADD COLUMN pode_editar INTEGER NOT NULL DEFAULT 0',
  // Versão da sessão: sobe quando a senha é trocada, e os logins antigos deixam de valer.
  'ALTER TABLE users ADD COLUMN sessao INTEGER NOT NULL DEFAULT 0',
  // Versão da ficha: sobe a cada salvamento, para duas pessoas editarem ao mesmo tempo sem uma apagar a outra.
  'ALTER TABLE characters ADD COLUMN versao INTEGER NOT NULL DEFAULT 0',
];

const SCHEMA_PG =
  SCHEMA_SQLITE.replace(/INTEGER PRIMARY KEY AUTOINCREMENT/g, 'SERIAL PRIMARY KEY')
    .replace(/ COLLATE NOCASE/g, '')
    .replace(/REAL/g, 'DOUBLE PRECISION') +
  `\nCREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (lower(username));`;

let impl;

if (PG) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  const toPg = (sql) => {
    let i = 0;
    return sql.replace(/\?/g, () => '$' + ++i);
  };
  // Contagens chegam como texto (bigint) e datas como Date no pg: normaliza.
  const fix = (row) => {
    for (const k of Object.keys(row)) {
      if (['n', 'players', 'pending'].includes(k)) row[k] = Number(row[k]);
      if (row[k] instanceof Date) row[k] = row[k].toISOString();
    }
    return row;
  };
  let ready = null;
  const init = () =>
    (ready ||= (async () => {
      await pool.query(SCHEMA_PG);
      for (const m of MIGRATIONS) await pool.query(m.replace('ADD COLUMN', 'ADD COLUMN IF NOT EXISTS'));
    })().catch((e) => {
      ready = null;
      throw e;
    }));
  impl = {
    async all(sql, params = []) {
      await init();
      return (await pool.query(toPg(sql), params)).rows.map(fix);
    },
    async get(sql, params = []) {
      return (await impl.all(sql, params))[0];
    },
    async run(sql, params = []) {
      await init();
      const r = await pool.query(toPg(sql), params);
      return { changes: r.rowCount, rows: r.rows };
    },
  };
} else {
  fs.mkdirSync(path.join(DATA_DIR, 'uploads'), { recursive: true });
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(path.join(DATA_DIR, 'britania.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;' + SCHEMA_SQLITE);
  for (const m of MIGRATIONS) {
    try {
      db.exec(m);
    } catch {
      /* coluna já existe */
    }
  }
  impl = {
    async all(sql, params = []) {
      return db.prepare(sql).all(...params);
    },
    async get(sql, params = []) {
      return db.prepare(sql).get(...params);
    },
    async run(sql, params = []) {
      const st = db.prepare(sql);
      if (/returning/i.test(sql)) {
        const rows = st.all(...params);
        return { changes: rows.length, rows };
      }
      return { changes: Number(st.run(...params).changes), rows: [] };
    },
  };
}

// Insere e devolve o id criado.
async function insert(sql, params) {
  const r = await impl.run(sql + ' RETURNING id', params);
  return Number(r.rows[0].id);
}

module.exports = { db: impl, insert, DATA_DIR, PG };
