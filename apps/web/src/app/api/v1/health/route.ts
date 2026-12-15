import { NextResponse } from "next/server";
import { count, ensureDbReady, entities, getDb, getDbDriverName } from "@metra/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  await ensureDbReady();
  const db = getDb();
  const [{ value: activeEntities }] = await db.select({ value: count() }).from(entities);
  const latencyMs = Date.now() - start;

  return NextResponse.json({
    status: "ok",
    service: "METRA API MIO",
    standard: "MIO-CNTI / OpenAPI 3.1",
    db: getDbDriverName(),
    activeEntities,
    latencyMs,
    timestampUtc: new Date().toISOString(),
  });
}
