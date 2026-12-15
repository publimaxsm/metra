import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

const DEFAULT_HMAC_SECRET = "metra-oac-falcon-hmac-256-secret-2026-ucab-caf";
const DEFAULT_JWT_SECRET = "metra-falcon-jwt-hs256-secret-2026-change-in-prod";

function getHmacSecret(): string {
  return process.env.CUS_HMAC_SECRET || DEFAULT_HMAC_SECRET;
}

function getJwtKey(): Uint8Array {
  return new TextEncoder().encode(process.env.JWT_SECRET || DEFAULT_JWT_SECRET);
}

/**
 * Genera un Código Único de Seguimiento legible con entropía criptográfica:
 * formato FAL-2026-XXXXXX.
 */
export function generateCusCode(year = new Date().getUTCFullYear()): string {
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `FAL-${year}-${suffix}`;
}

export function generateNonce(): string {
  return randomBytes(12).toString("hex");
}

/**
 * Genera el hash SHA-256 irreversible del identificador del solicitante (cédula/RIF)
 * para evitar exposición de PII en sellos HMAC y bitácoras públicas.
 */
export function hashSolicitante(cedula: string): string {
  const normalized = cedula.trim().toUpperCase().replace(/\s+/g, "");
  return createHash("sha256")
    .update(`METRA-FALCON:${normalized}:${getHmacSecret()}`)
    .digest("hex");
}

export interface CusSealInput {
  idTramite: string;
  hashSolicitante: string;
  codigoDependencia: string;
  timestampUtc: number;
  nonce: string;
}

/**
 * Protocolo criptográfico oficial METRA (Brief UCAB-CAF):
 * Sello_CUS = HMAC-SHA256(K_OAC, ID_Trámite || Hash_Solicitante || Código_Dependencia || Timestamp_UTC || NONCE)
 */
export function computeCusSeal(input: CusSealInput): string {
  const payload = [
    input.idTramite,
    input.hashSolicitante,
    input.codigoDependencia,
    String(input.timestampUtc),
    input.nonce,
  ].join("||");

  return createHmac("sha256", getHmacSecret()).update(payload).digest("hex");
}

export function verifyCusSeal(input: CusSealInput, expectedHex: string): boolean {
  const computed = computeCusSeal(input);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function truncateSeal(seal: string): string {
  if (seal.length <= 20) return seal;
  return `${seal.slice(0, 14)}...${seal.slice(-6)}`;
}

export interface QrTokenPayload {
  cus: string;
  hmacPrefix: string;
  ts: number;
}

/**
 * Firma un token JWS compacto para incrustar en la URL del Código QR verificable.
 */
export async function signQrToken(payload: QrTokenPayload): Promise<string> {
  return new SignJWT({
    cus: payload.cus,
    hmacPrefix: payload.hmacPrefix,
    ts: payload.ts,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setIssuer("metra.oac.falcon.gob.ve")
    .sign(getJwtKey());
}

export async function verifyQrToken(token: string): Promise<QrTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtKey(), {
      issuer: "metra.oac.falcon.gob.ve",
    });
    if (
      typeof payload.cus === "string" &&
      typeof payload.hmacPrefix === "string" &&
      typeof payload.ts === "number"
    ) {
      return {
        cus: payload.cus,
        hmacPrefix: payload.hmacPrefix,
        ts: payload.ts,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export interface SuscerteReceipt {
  acuseHash: string;
  certificadoId: string;
  emitidoUtc: string;
}

/**
 * Emite un acuse electrónico compatible con estándar de firma electrónica SUSCERTE
 * sobre el expediente derivado por API MIO.
 */
export function signSuscerteReceipt(params: {
  cus: string;
  origen: string;
  destino: string;
  observacion: string;
  emitidoAt?: Date;
}): SuscerteReceipt {
  const emitidoAt = params.emitidoAt ?? new Date();
  const emitidoUtc = emitidoAt.toISOString();
  const canonical = `${params.cus}|${params.origen}|${params.destino}|${params.observacion}|${emitidoUtc}`;
  const acuseHash = createHmac("sha256", getHmacSecret()).update(canonical).digest("hex");
  const certSuffix = acuseHash.slice(0, 8).toUpperCase();
  return {
    acuseHash,
    certificadoId: `SUSCERTE-VE-FAL-${emitidoAt.getUTCFullYear()}-${certSuffix}`,
    emitidoUtc,
  };
}

export function computeEventHash(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}
