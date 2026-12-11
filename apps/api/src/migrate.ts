import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadConfig } from './config.js';
import { createPool } from './db.js';

// Aplica las migraciones pendientes de apps/api/drizzle y termina.
// En producción corre antes de arrancar la API (script start:prod), así cada deploy
// deja la base al día sin tener que correr drizzle-kit a mano contra producción.
// Usa la misma tabla de control que `drizzle-kit migrate` (drizzle.__drizzle_migrations),
// así que las dos formas son intercambiables: nunca aplica dos veces la misma migración.
const config = loadConfig();
if (!config.DATABASE_URL) {
  console.error('Falta DATABASE_URL: no hay base contra la cual migrar.');
  process.exit(1);
}

const pool = createPool(config.DATABASE_URL);
try {
  // '../drizzle' queda en apps/api/drizzle, tanto desde src/ como desde dist/.
  await migrate(drizzle(pool), { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  console.log('Migraciones al día.');
} finally {
  await pool.end();
}
