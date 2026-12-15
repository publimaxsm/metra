import { NextResponse } from "next/server";
import {
  computeLopaStatus,
  FASE_LABELS,
  type TramiteFase,
} from "@metra/crypto";
import { truncateSeal, verifyCusSeal } from "@metra/crypto/server";
import { ensureDbReady, eq, getDb, tramiteEventos, tramites } from "@metra/db";

export const dynamic = "force-dynamic";

/**
 * Consulta pública de trazabilidad por CUS.
 * Aplica Data Masking estricto: jamás expone cédula, contacto ni datos médicos privados.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ cus: string }> }
) {
  await ensureDbReady();
  const { cus: rawCus } = await context.params;
  const cus = rawCus.trim().toUpperCase();

  const db = getDb();
  const [row] = await db.select().from(tramites).where(eq(tramites.cus, cus)).limit(1);

  if (!row) {
    return NextResponse.json(
      { error: `No se encontró ningún expediente con el código ${cus}.` },
      { status: 404 }
    );
  }

  const events = await db
    .select({
      id: tramiteEventos.id,
      fase: tramiteEventos.fase,
      titulo: tramiteEventos.titulo,
      detallePublico: tramiteEventos.detallePublico,
      hashEvento: tramiteEventos.hashEvento,
      createdAt: tramiteEventos.createdAt,
    })
    .from(tramiteEventos)
    .where(eq(tramiteEventos.cus, cus));

  events.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const cerrado = row.fase === "respuesta_emitida";
  const lopa = computeLopaStatus(row.createdAt, row.lopaDiasPlazo, new Date(), cerrado);
  const hmacValido = verifyCusSeal(
    {
      idTramite: row.cus,
      hashSolicitante: row.hashSolicitante,
      codigoDependencia: "OAC-CORO",
      timestampUtc: row.timestampUtc,
      nonce: row.nonce,
    },
    row.hmacSeal
  );

  return NextResponse.json({
    cus: row.cus,
    tipoPqrs: row.tipoPqrs,
    materia: row.materia,
    municipio: row.municipio,
    municipioIne: row.municipioIne,
    dependenciaActual: row.dependenciaActual,
    fase: row.fase as TramiteFase,
    faseLabel: FASE_LABELS[row.fase as TramiteFase] ?? row.fase,
    observacionPublica: row.observacionPublica,
    hmacValido,
    hmacTruncado: truncateSeal(row.hmacSeal),
    timestampUtc: row.timestampUtc,
    lopa,
    eventos: events.map((ev) => ({
      id: ev.id,
      fase: ev.fase,
      titulo: ev.titulo,
      detallePublico: ev.detallePublico,
      hashTruncado: truncateSeal(ev.hashEvento),
      createdAt: ev.createdAt.toISOString(),
    })),
    dataMaskingActivo: true,
    updatedAt: row.updatedAt.toISOString(),
  });
}
