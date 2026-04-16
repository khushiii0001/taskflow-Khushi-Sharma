import fs from 'fs';
import path from 'path';

function migrationVersion(filename) {
  const m = filename.match(/^(\d+)_/);
  return m ? parseInt(m[1], 10) : 0;
}

/**
 * Applies *.up.sql files in order, compatible with golang-migrate's schema_migrations table.
 */
export async function runMigrations(pool, migrationsDir) {
  const abs = path.resolve(migrationsDir);
  const files = fs
    .readdirSync(abs)
    .filter((f) => f.endsWith('.up.sql'))
    .sort((a, b) => migrationVersion(a) - migrationVersion(b));

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version bigint NOT NULL PRIMARY KEY,
        dirty boolean NOT NULL
      )
    `);

    for (const file of files) {
      const version = migrationVersion(file);
      const { rows } = await client.query(
        'SELECT version FROM schema_migrations WHERE version = $1',
        [version]
      );
      if (rows.length > 0) continue;

      const sql = fs.readFileSync(path.join(abs, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (version, dirty) VALUES ($1, false)',
          [version]
        );
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      }
    }
  } finally {
    client.release();
  }
}
