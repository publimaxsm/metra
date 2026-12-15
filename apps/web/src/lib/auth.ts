import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@metra/db";

export const SESSION_COOKIE_NAME = "metra_session";

const DEFAULT_JWT_SECRET = "metra-falcon-jwt-hs256-secret-2026-change-in-prod";

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(process.env.JWT_SECRET || DEFAULT_JWT_SECRET);
}

export interface SessionUser {
  id: number;
  email: string;
  nombre: string;
  rol: UserRole;
  dependencia: string;
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: String(user.id),
    email: user.email,
    nombre: user.nombre,
    rol: user.rol,
    dependencia: user.dependencia,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .setIssuer("metra.oac.falcon.gob.ve")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      issuer: "metra.oac.falcon.gob.ve",
    });
    if (
      typeof payload.sub === "string" &&
      typeof payload.email === "string" &&
      typeof payload.nombre === "string" &&
      typeof payload.rol === "string" &&
      typeof payload.dependencia === "string"
    ) {
      return {
        id: Number(payload.sub),
        email: payload.email,
        nombre: payload.nombre,
        rol: payload.rol as UserRole,
        dependencia: payload.dependencia,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return verifySessionToken(token);
  }
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!cookieToken) return null;
  return verifySessionToken(cookieToken);
}

export async function requireRole(
  allowedRoles: readonly UserRole[]
): Promise<{ ok: true; user: SessionUser } | { ok: false; status: 401 | 403; error: string }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: "Autenticación institucional requerida (OAuth 2.0 / JWT).",
    };
  }
  if (!allowedRoles.includes(user.rol)) {
    return {
      ok: false,
      status: 403,
      error: `Acceso denegado para el rol ${user.rol}.`,
    };
  }
  return { ok: true, user };
}
