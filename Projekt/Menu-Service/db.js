import { Pool } from "pg";

const pool = new Pool({
  host: process.env.PGHOST || 'menu-db',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || process.env.POSTGRES_DB || 'menu_db',
  user: process.env.PGUSER || process.env.POSTGRES_USER,
  password: process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD,
});

export async function query(text, params) {
  return pool.query(text, params);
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
