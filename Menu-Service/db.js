import { Pool } from "pg";

// Create a Postgres connection pool using environment variables or defaults
const pool = new Pool({
  host: process.env.PGHOST || 'menu-db',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || process.env.POSTGRES_DB || 'menu_db',
  user: process.env.PGUSER || process.env.POSTGRES_USER,
  password: process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD,
  max: process.env.PG_POOL_MAX ? Number(process.env.PG_POOL_MAX) : 20,
  idleTimeoutMillis: process.env.PG_IDLE_TIMEOUT ? Number(process.env.PG_IDLE_TIMEOUT) : 30000,
  connectionTimeoutMillis: process.env.PG_CONN_TIMEOUT ? Number(process.env.PG_CONN_TIMEOUT) : 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle Postgres client', err);
});

export async function query(text, params) {
  return pool.query(text, params);
}

export async function getActiveConnectionCount() {
  const res = await pool.query("SELECT count(*)::int AS cnt FROM pg_stat_activity WHERE datname = current_database();");
  return res.rows[0] ? Number(res.rows[0].cnt) : 0;
}

export async function ensureSchema() {
  // Run all SQL migrations in the migrations folder (ordered by filename)
  const fs = await import('fs/promises');
  const migrationsDir = new URL('./migrations/', import.meta.url);
  const files = await fs.readdir(migrationsDir);
  const sqlFiles = files.filter(f => f.endsWith('.sql')).sort();
  for (const f of sqlFiles) {
    const p = new URL(`./migrations/${f}`, import.meta.url);
    const sql = await fs.readFile(p, 'utf8');
    await pool.query(sql);
  }
}

export default pool;
