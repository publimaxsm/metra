import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { computeLopaStatus } from "@metra/crypto";
import { truncateSeal, verifyCusSeal } from "@metra/crypto/server";
import { ensureDbReady, eq, getDb, tramites } from "@metra/db";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ cus: string }> }
) {
  await ensureDbReady();
  const { cus: rawCus } = await context.params;
  const cus = rawCus.trim().toUpperCase();

  const db = getDb();
  const [row] = await db.select().from(tramites).where(eq(tramites.cus, cus)).limit(1);

  if (!row) {
    return NextResponse.json(
      { error: `Comprobante no encontrado para ${cus}.` },
      { status: 404 }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
  const verificationUrl = `${origin}/seguimiento?cus=${encodeURIComponent(row.cus)}&sig=${encodeURIComponent(row.qrToken)}`;

  const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: "#2A211A",
      light: "#FDFBF7",
    },
  });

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
    timestampUtc: row.timestampUtc,
    radicadoIso: row.createdAt.toISOString(),
    hmacTruncado: truncateSeal(row.hmacSeal),
    hmacValido,
    verificationUrl,
    qrDataUrl,
    lopa,
    recaudosCount: row.recaudosJson.length,
  });
}
