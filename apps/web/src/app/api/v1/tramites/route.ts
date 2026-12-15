import { NextResponse } from "next/server";
import { z } from "zod";
import {
  computeLopaStatus,
  findMunicipalityByName,
  PQRS_TYPES,
  TRAMITE_MATERIAS,
  type TramiteFase,
} from "@metra/crypto";
import {
  computeCusSeal,
  computeEventHash,
  generateCusCode,
  generateNonce,
  hashSolicitante,
  signQrToken,
  truncateSeal,
} from "@metra/crypto/server";
import {
  desc,
  ensureDbReady,
  getDb,
  tramiteEventos,
  tramites,
} from "@metra/db";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

const recaudoSchema = z.object({
  nombre: z.string().min(1).max(160),
  tamanoKb: z.number().int().min(1).max(25600),
  tipoMime: z.string().min(3).max(80).default("application/pdf"),
  hashSha256: z.string().min(6).max(64).default("local_sha256"),
});

const createTramiteSchema = z.object({
  tipoPqrs: z.enum(PQRS_TYPES),
  materia: z.enum(TRAMITE_MATERIAS),
  municipio: z.string().min(2).max(60),
  asunto: z.string().min(5).max(180),
  descripcion: z.string().min(8).max(2000),
  solicitanteNombre: z.string().min(3).max(120),
  solicitanteCedula: z.string().min(5).max(24),
  solicitanteContacto: z.string().min(6).max(80),
  canalOrigen: z
    .enum(["pwa_ciudadano", "taquilla_oac", "vocero_comunal", "offline_sync"])
    .default("pwa_ciudadano"),
  recaudos: z.array(recaudoSchema).max(5).default([]),
});

export async function POST(request: Request) {
  await ensureDbReady();
  const body = await request.json().catch(() => null);
  const parsed = createTramiteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Datos de solicitud incompletos o inválidos.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const muni = findMunicipalityByName(parsed.data.municipio);
  if (!muni) {
    return NextResponse.json(
      { error: "Municipio del Estado Falcón no reconocido." },
      { status: 400 }
    );
  }

  const now = new Date();
  const timestampUtc = Math.floor(now.getTime() / 1000);
  const cus = generateCusCode(now.getUTCFullYear());
  const nonce = generateNonce();
  const solHash = hashSolicitante(parsed.data.solicitanteCedula);

  const hmacSeal = computeCusSeal({
    idTramite: cus,
    hashSolicitante: solHash,
    codigoDependencia: "OAC-CORO",
    timestampUtc,
    nonce,
  });

  const qrToken = await signQrToken({
    cus,
    hmacPrefix: hmacSeal.slice(0, 16),
    ts: timestampUtc,
  });

  const db = getDb();
  const [inserted] = await db
    .insert(tramites)
    .values({
      cus,
      tipoPqrs: parsed.data.tipoPqrs,
      materia: parsed.data.materia,
      municipio: muni.nombre,
      municipioIne: muni.ine,
      asunto: parsed.data.asunto.trim(),
      descripcion: parsed.data.descripcion.trim(),
      solicitanteNombre: parsed.data.solicitanteNombre.trim(),
      solicitanteCedula: parsed.data.solicitanteCedula.trim().toUpperCase(),
      solicitanteContacto: parsed.data.solicitanteContacto.trim(),
      hashSolicitante: solHash,
      dependenciaActual: "OAC Coro",
      fase: "recibido_oac",
      lopaDiasPlazo: 15,
      escaladoDireccion: false,
      hmacSeal,
      nonce,
      timestampUtc,
      qrToken,
      canalOrigen: parsed.data.canalOrigen,
      recaudosJson: parsed.data.recaudos,
      observacionPublica:
        "Solicitud radicada en la Ventanilla Digital METRA; en cola de validación OAC Coro.",
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await db.insert(tramiteEventos).values({
    tramiteId: inserted.id,
    cus,
    fase: "recibido_oac",
    titulo: "1. Recibido en OAC Coro",
    detallePublico: `Comprobante ${cus} emitido con sello HMAC-SHA256 (${parsed.data.canalOrigen === "offline_sync" ? "sincronizado desde cola offline" : "radicación directa"}).`,
    actorRol: parsed.data.canalOrigen,
    actorNombre: "Ventanilla Digital METRA",
    hashEvento: computeEventHash([cus, "recibido_oac", String(timestampUtc), nonce]),
    createdAt: now,
  });

  const lopa = computeLopaStatus(now, inserted.lopaDiasPlazo, now, false);

  return NextResponse.json(
    {
      cus: inserted.cus,
      tipoPqrs: inserted.tipoPqrs,
      materia: inserted.materia,
      municipio: inserted.municipio,
      municipioIne: inserted.municipioIne,
      timestampUtc,
      hmacTruncado: truncateSeal(hmacSeal),
      hmacSeal,
      qrToken,
      lopa,
    },
    { status: 201 }
  );
}

export async function GET(request: Request) {
  const auth = await requireRole(["analista_oac", "director_oac", "admin_ti"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await ensureDbReady();
  const db = getDb();
  const url = new URL(request.url);
  const estadoFilter = url.searchParams.get("estado") ?? "todos";
  const searchQuery = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const municipioFilter = (url.searchParams.get("municipio") ?? "").trim().toLowerCase();

  const rows = await db.select().from(tramites).orderBy(desc(tramites.createdAt));

  const enriched = rows.map((row) => {
    const cerrado = row.fase === "respuesta_emitida";
    const lopa = computeLopaStatus(row.createdAt, row.lopaDiasPlazo, new Date(), cerrado);
    return {
      id: row.id,
      cus: row.cus,
      tipoPqrs: row.tipoPqrs,
      materia: row.materia,
      municipio: row.municipio,
      municipioIne: row.municipioIne,
      asunto: row.asunto,
      solicitanteNombre: row.solicitanteNombre,
      dependenciaActual: row.dependenciaActual,
      fase: row.fase as TramiteFase,
      escaladoDireccion: row.escaladoDireccion || lopa.debeEscalar,
      canalOrigen: row.canalOrigen,
      recaudosCount: row.recaudosJson.length,
      observacionPublica: row.observacionPublica,
      lopa,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const metrics = {
    total: enriched.length,
    enPlazo: enriched.filter((r) => r.lopa.status === "verde").length,
    alerta: enriched.filter((r) => r.lopa.status === "amarillo").length,
    vencidos: enriched.filter((r) => r.lopa.status === "rojo").length,
    derivacionMediaHoras: 6.4,
  };

  const filtered = enriched.filter((item) => {
    if (estadoFilter !== "todos" && item.lopa.status !== estadoFilter) return false;
    if (municipioFilter && item.municipio.toLowerCase() !== municipioFilter) return false;
    if (searchQuery) {
      const haystack = `${item.cus} ${item.municipio} ${item.tipoPqrs} ${item.materia} ${item.asunto} ${item.dependenciaActual}`.toLowerCase();
      if (!haystack.includes(searchQuery)) return false;
    }
    return true;
  });

  return NextResponse.json({
    metrics,
    items: filtered,
    operator: auth.user,
  });
}
