import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

export type MetraDb = PgliteDatabase<typeof schema>;

type GlobalDbCache = {
  __metraDb?: MetraDb;
  __metraPool?: Pool;
  __metraPglite?: PGlite;
  __metraReadyPromise?: Promise<void>;
};

const g = globalThis as unknown as GlobalDbCache;

function resolveLocalPgDataDir(): string | undefined {
  try {
    if (process.env.VERCEL) {
      const tmpDir = "/tmp/.metra-pgdata";
      fs.mkdirSync(tmpDir, { recursive: true });
      return tmpDir;
    }

    const cwd = process.cwd();
    const candidates = [
      path.resolve(cwd, ".metra-pgdata"),
      path.resolve(cwd, "../../.metra-pgdata"),
    ];
    const rootDir = fs.existsSync(path.resolve(cwd, "packages"))
      ? candidates[0]
      : candidates[1];
    fs.mkdirSync(rootDir, { recursive: true });
    return rootDir;
  } catch {
    return undefined;
  }
}

export function getDb(): MetraDb {
  if (g.__metraDb) return g.__metraDb;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    const pool = new Pool({ connectionString: databaseUrl });
    g.__metraPool = pool;
    g.__metraDb = drizzlePg(pool, { schema }) as unknown as MetraDb;
    return g.__metraDb;
  }

  const dataDir = resolveLocalPgDataDir();
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  g.__metraPglite = client;
  g.__metraDb = drizzlePglite(client, { schema });
  return g.__metraDb;
}

export async function execRawSql(sqlText: string): Promise<void> {
  getDb();
  if (g.__metraPool) {
    await g.__metraPool.query(sqlText);
  } else if (g.__metraPglite) {
    await g.__metraPglite.exec(sqlText);
  }
}

export function getDbDriverName(): "postgresql" | "pglite-embedded" {
  return process.env.DATABASE_URL?.trim() ? "postgresql" : "pglite-embedded";
}
