import 'dotenv/config';
import pg from 'pg';

// Marca o início da rodada pelo relógio do BANCO (não o deste computador, que pode ter diferença):
// a limpeza do fim (global-teardown.ts) só apaga o que foi criado depois deste instante.
export default async function globalSetup() {
  if (!process.env.DATABASE_URL) return;
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    process.env.E2E_RUN_STARTED_AT = (await c.query(`select to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as t`)).rows[0].t;
  } finally {
    await c.end();
  }
}
