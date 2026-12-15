import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady, eq, getDb, users, verifyPassword } from "@metra/db";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

export async function POST(request: Request) {
  await ensureDbReady();
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Correo o contraseña con formato inválido." },
      { status: 400 }
    );
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user || !user.activo || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json(
      { error: "Credenciales institucionales inválidas." },
      { status: 401 }
    );
  }

  const sessionUser = {
    id: user.id,
    email: user.email,
    nombre: user.nombre,
    rol: user.rol,
    dependencia: user.dependencia,
  };
  const token = await signSessionToken(sessionUser);
  const isHttps =
    request.url.startsWith("https://") ||
    request.headers.get("x-forwarded-proto") === "https";

  const response = NextResponse.json({
    ok: true,
    user: sessionUser,
    tokenType: "Bearer",
    accessToken: token,
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge: 60 * 60 * 8,
  });

  return response;
}
