import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * A single pg Pool reused across hot reloads / serverless invocations.
 * Works locally (Docker Postgres) and on Vercel against a Neon pooled
 * connection string — both via a standard DATABASE_URL.
 */
const globalForDb = globalThis as unknown as { __plannerPool?: Pool };

function makePool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local (local) or set it in your Vercel project settings.",
    );
  }
  // Enable TLS for managed providers (Neon/Vercel) but not for local docker.
  const needsSsl = /neon\.tech|vercel|sslmode=require|amazonaws/.test(connectionString);
  return new Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });
}

export const pool: Pool = globalForDb.__plannerPool ?? makePool();
if (process.env.NODE_ENV !== "production") globalForDb.__plannerPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
