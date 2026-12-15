import { NextResponse } from "next/server";
import { z } from "zod";
import { signSuscerteReceipt } from "@metra/crypto/server";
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

const acuseSchema = z.object({
  observacion: z.string().min(6).max(600),
  estadoFinal: z.enum(["en_evaluacion", "respuesta_emitida"]).default("respuesta_emitida"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ cus: string }> }
) {
  const auth = await requireRole([
    "enlace_ente_piloto",
    "director_oac",
    "admin_ti",
  ]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await ensureDbReady();
  const { cus: rawCus } = await context.params;
  const cus = rawCus.trim().toUpperCase();

  const body = await request.json().catch(() => null);
  const parsed = acuseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Debe indicar una observación técnica válida (mínimo 6 caracteres)." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [row] = await db.select().from(tramites).where(eq(tramites.cus, cus)).limit(1);
  if (!row) {
    return NextResponse.json({ error: `Expediente ${cus} no encontrado.` }, { status: 404 });
  }

  const [deriv] = await db
    .select()
    .from(derivacionesMio)
    .where(eq(derivacionesMio.cus, cus))
    .orderBy(desc(derivacionesMio.createdAt))
    .limit(1);

  if (!deriv) {
    return NextResponse.json(
      { error: `El expediente ${cus} aún no posee una derivación MIO registrada.` },
      { status: 400 }
    );
  }

  const now = new Date();
  const receipt = signSuscerteReceipt({
    cus,
    origen: deriv.origenCodigo,
    destino: deriv.destinoCodigo,
    observacion: parsed.data.observacion.trim(),
    emitidoAt: now,
  });

  const nextPayload = {
    ...deriv.payloadJson,
    acuse_suscerte: receipt.certificadoId,
  };

  await db
    .update(derivacionesMio)
    .set({
      payloadJson: nextPayload,
      acuseSuscerteHash: receipt.acuseHash,
      acuseCertificadoId: receipt.certificadoId,
      acuseEmitidoAt: now,
      acuseObservacion: parsed.data.observacion.trim(),
    })
    .where(eq(derivacionesMio.id, deriv.id));

  await db
    .update(tramites)
    .set({
      fase: parsed.data.estadoFinal,
      observacionPublica: parsed.data.observacion.trim(),
      updatedAt: now,
    })
    .where(eq(tramites.id, row.id));

  const titulo =
    parsed.data.estadoFinal === "respuesta_emitida"
      ? "4. Respuesta oficial emitida"
      : "3. En evaluación técnica";

  await db.insert(tramiteEventos).values({
    tramiteId: row.id,
    cus,
    fase: parsed.data.estadoFinal,
    titulo,
    detallePublico: `${parsed.data.observacion.trim()} (Acuse ${receipt.certificadoId})`,
    actorRol: auth.user.rol,
    actorNombre: auth.user.nombre,
    hashEvento: receipt.acuseHash,
    createdAt: now,
  });

  return NextResponse.json({
    ok: true,
    cus,
    fase: parsed.data.estadoFinal,
    receipt,
  });
}
