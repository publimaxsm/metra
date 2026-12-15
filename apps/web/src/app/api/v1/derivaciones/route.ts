import { NextResponse } from "next/server";
import { z } from "zod";
import { computeLopaStatus } from "@metra/crypto";
import { computeEventHash } from "@metra/crypto/server";
import {
  derivacionesMio,
  desc,
  ensureDbReady,
  eq,
  getDb,
  tramiteEventos,
  tramites,
} from "@metra/db";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

const derivacionSchema = z.object({
  cus: z.string().min(6).max(32),
  destinoCodigo: z.string().default("ENTE-SALUD-FAL"),
  accion: z.enum(["derivar", "escalar"]).default("derivar"),
});

export async function GET() {
  const auth = await requireRole([
    "enlace_ente_piloto",
    "analista_oac",
    "director_oac",
    "admin_ti",
  ]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await ensureDbReady();
  const db = getDb();

  const derivs = await db
    .select()
    .from(derivacionesMio)
    .orderBy(desc(derivacionesMio.createdAt));

  const allTramites = await db.select().from(tramites);
  const byCus = new Map(allTramites.map((t) => [t.cus, t]));

  const items = derivs.map((d) => {
    const t = byCus.get(d.cus);
    const lopa = t
      ? computeLopaStatus(
          t.createdAt,
          t.lopaDiasPlazo,
          new Date(),
          t.fase === "respuesta_emitida"
        )
      : null;
    return {
      id: d.id,
      cus: d.cus,
      origenCodigo: d.origenCodigo,
      destinoCodigo: d.destinoCodigo,
      httpStatus: d.httpStatus,
      latenciaMs: d.latenciaMs,
      payloadJson: d.payloadJson,
      acuseSuscerteHash: d.acuseSuscerteHash,
      acuseCertificadoId: d.acuseCertificadoId,
      acuseEmitidoAt: d.acuseEmitidoAt ? d.acuseEmitidoAt.toISOString() : null,
      acuseObservacion: d.acuseObservacion,
      createdAt: d.createdAt.toISOString(),
      tramite: t
        ? {
            tipoPqrs: t.tipoPqrs,
            materia: t.materia,
            municipio: t.municipio,
            asunto: t.asunto,
            fase: t.fase,
            recaudosCount: t.recaudosJson.length,
            observacionPublica: t.observacionPublica,
            lopa,
          }
        : null,
    };
  });

  return NextResponse.json({
    nodo: "ENTE-SALUD-FAL",
    estadoNodo: "HTTP 200 · MIO v1.0",
    items,
    operator: auth.user,
  });
}

export async function POST(request: Request) {
  const start = Date.now();
  const auth = await requireRole(["analista_oac", "director_oac", "admin_ti"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await ensureDbReady();
  const body = await request.json().catch(() => null);
  const parsed = derivacionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Solicitud de derivación MIO inválida." },
      { status: 400 }
    );
  }

  const cus = parsed.data.cus.trim().toUpperCase();
  const db = getDb();
  const [row] = await db.select().from(tramites).where(eq(tramites.cus, cus)).limit(1);

  if (!row) {
    return NextResponse.json(
      { error: `Expediente ${cus} no encontrado.` },
      { status: 404 }
    );
  }

  const now = new Date();
  const lopa = computeLopaStatus(row.createdAt, row.lopaDiasPlazo, now, false);

  if (parsed.data.accion === "escalar") {
    await db
      .update(tramites)
      .set({
        escaladoDireccion: true,
        dependenciaActual: "Dirección General OAC",
        observacionPublica:
          "Expediente escalado a Dirección General OAC para resolución prioritaria LOPA.",
        updatedAt: now,
      })
      .where(eq(tramites.id, row.id));

    await db.insert(tramiteEventos).values({
      tramiteId: row.id,
      cus,
      fase: row.fase,
      titulo: "Escalamiento automático LOPA",
      detallePublico:
        "Caso asignado con prioridad a Dirección General OAC por alerta de plazo legal.",
      actorRol: auth.user.rol,
      actorNombre: auth.user.nombre,
      hashEvento: computeEventHash([cus, "escalar", now.toISOString()]),
      createdAt: now,
    });

    return NextResponse.json({
      ok: true,
      cus,
      accion: "escalar",
      dependenciaActual: "Dirección General OAC",
    });
  }

  const payload = {
    cus: row.cus,
    municipio_ine: row.municipioIne,
    categoria: `${row.tipoPqrs.toUpperCase()}_${row.materia.toUpperCase().replace(/\s+/g, "_")}`,
    lopa_dias_restantes: lopa.diasRestantes,
    hmac_sha256: row.hmacSeal.slice(0, 20),
    acuse_suscerte: "PENDIENTE",
    origen: "OAC-CORO",
    destino: parsed.data.destinoCodigo,
  };

  const latenciaMs = Math.max(48, Date.now() - start);

  const [deriv] = await db
    .insert(derivacionesMio)
    .values({
      tramiteId: row.id,
      cus: row.cus,
      origenCodigo: "OAC-CORO",
      destinoCodigo: parsed.data.destinoCodigo,
      payloadJson: payload,
      httpStatus: 200,
      latenciaMs,
      createdAt: now,
    })
    .returning();

  await db
    .update(tramites)
    .set({
      fase: "derivado_api",
      dependenciaActual: "Secretaría de Salud (Ente piloto)",
      observacionPublica:
        "Derivado electrónicamente vía API MIO a la Secretaría Regional de Salud.",
      updatedAt: now,
    })
    .where(eq(tramites.id, row.id));

  await db.insert(tramiteEventos).values({
    tramiteId: row.id,
    cus: row.cus,
    fase: "derivado_api",
    titulo: "2. Derivado vía API MIO",
    detallePublico: `Transferencia electrónica MIO-CNTI completada en ${latenciaMs} ms hacia Secretaría de Salud.`,
    actorRol: auth.user.rol,
    actorNombre: auth.user.nombre,
    hashEvento: computeEventHash([row.cus, "derivado_api", now.toISOString()]),
    createdAt: now,
  });

  return NextResponse.json({
    ok: true,
    derivacion: {
      id: deriv.id,
      cus: deriv.cus,
      httpStatus: deriv.httpStatus,
      latenciaMs: deriv.latenciaMs,
      payloadJson: payload,
    },
  });
}
