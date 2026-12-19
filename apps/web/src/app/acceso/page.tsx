"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { MetraLogo } from "@/components/metra-logo";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  {
    label: "Analista OAC Coro",
    email: "analista@oac.falcon.gob.ve",
    target: "oac" as const,
  },
  {
    label: "Dirección General OAC",
    email: "director@oac.falcon.gob.ve",
    target: "oac" as const,
  },
  {
    label: "Secretaría de Salud (Ente Piloto)",
    email: "salud@entepiloto.falcon.gob.ve",
    target: "ente" as const,
  },
];

export default function AccesoInstitucionalPage() {
  const router = useRouter();
  const [area, setArea] = useState<"oac" | "ente">("oac");
  const [email, setEmail] = useState("analista@oac.falcon.gob.ve");
  const [password, setPassword] = useState("Metra2026!");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectArea = (next: "oac" | "ente") => {
    setArea(next);
    setEmail(
      next === "oac"
        ? "analista@oac.falcon.gob.ve"
        : "salud@entepiloto.falcon.gob.ve"
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const body = (await res.json().catch(() => null)) as {
        error?: string;
        user?: { rol?: string };
      } | null;

      if (!res.ok) {
        throw new Error(body?.error || "Credenciales institucionales inválidas.");
      }

      const rol = body?.user?.rol;
      if (rol === "enlace_ente_piloto") {
        router.push("/ente-piloto");
      } else {
        router.push("/oac");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de autenticación.");
      setLoading(false);
    }
  };

  return (
    <div className="bg-terra-grid flex min-h-dvh flex-col text-[#2A211A] lg:flex-row">
      {/* Panel izquierdo Espresso (1:1 con FigCraft Vista 7) */}
      <aside className="flex flex-col justify-between gap-8 bg-[#2A211A] p-7 text-[#F3ECE0] lg:w-[480px] lg:shrink-0 lg:p-12 xl:w-[540px]">
        <Link href="/" aria-label="Volver al inicio METRA">
          <MetraLogo variant="hueso" height={20} />
        </Link>

        <div className="flex flex-col gap-3">
          <h1 className="text-[30px] font-medium leading-[1.12] text-[#F3ECE0] sm:text-[36px]">
            De la caja negra a la caja de cristal
          </h1>
          <p className="max-w-[40ch] text-[15px] leading-relaxed text-[#E2D3B8]">
            Acceso exclusivo para los 18 analistas de la OAC Coro, Dirección
            General y enlaces del ente descentralizado piloto bajo OAuth 2.0, JWT
            y control RBAC.
          </p>
        </div>

        <div className="flex flex-col gap-1 border-t border-[#F3ECE0]/12 pt-4">
          <p className="text-xs text-[#E2D3B8]">
            OAC Coro · Gobernación del Estado Falcón
          </p>
          <p className="font-mono text-[11px] text-[#A89C8E]">
            TLS 1.3 · RBAC · Firma SUSCERTE · Norma MIO-CNTI
          </p>
        </div>
      </aside>

      {/* Workspace derecho: Tarjeta de Acceso */}
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center p-5 sm:p-10"
      >
        <section className="metra-enter surface-card w-full max-w-[440px] rounded-2xl border border-[#2A211A]/12 bg-[#FDFBF7] p-6 sm:p-8">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-[22px] font-medium text-[#2A211A]">
              Acceso institucional
            </h2>
            <p className="text-[13px] text-[#5A4E42]">
              Ingresa con tus credenciales asignadas por la Dirección de
              Informática.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Seleccionar dependencia"
            className="mt-5 grid grid-cols-2 gap-1 rounded-[10px] bg-[#EBE2D2] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={area === "oac"}
              onClick={() => selectArea("oac")}
              className={cn(
                "btn-tactile h-9 rounded-lg text-[13px]",
                area === "oac"
                  ? "btn-primary-dark bg-[#2A211A] font-medium text-[#F3ECE0]"
                  : "text-[#5A4E42] hover:text-[#2A211A]"
              )}
            >
              OAC Coro
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={area === "ente"}
              onClick={() => selectArea("ente")}
              className={cn(
                "btn-tactile h-9 rounded-lg text-[13px]",
                area === "ente"
                  ? "btn-primary-dark bg-[#2A211A] font-medium text-[#F3ECE0]"
                  : "text-[#5A4E42] hover:text-[#2A211A]"
              )}
            >
              Ente Piloto
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-email"
                className="text-xs font-medium text-[#5A4E42]"
              >
                Correo institucional
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0]/60 px-3.5 text-sm text-[#2A211A] hover:border-[#2A211A]/25"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-password"
                className="text-xs font-medium text-[#5A4E42]"
              >
                Contraseña
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0]/60 px-3.5 text-sm text-[#2A211A] hover:border-[#2A211A]/25"
              />
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-[#9E2F24]/25 bg-[#F9E4E1] px-3 py-2 text-xs font-medium text-[#9E2F24]"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile btn-primary-dark inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#2A211A] px-5 text-sm font-medium text-[#F3ECE0] hover:bg-[#3A2F26] disabled:opacity-60"
            >
              <ShieldCheck className="size-4 text-[#C69C6D]" strokeWidth={1.5} />
              {loading ? "Verificando JWT..." : "Iniciar sesión segura"}
            </button>
          </form>

          {/* Accesos rápidos de validación piloto */}
          <details className="mt-5 border-t border-[#2A211A]/10 pt-4 text-xs">
            <summary className="flex cursor-pointer items-center gap-2 font-medium text-[#2A211A] hover:text-[#5A4E42]">
              <KeyRound className="size-4 text-[#5A4E42]" strokeWidth={1.5} />
              Credenciales de validación piloto (clic para rellenar)
            </summary>
            <div className="mt-3 flex flex-col gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setArea(acc.target);
                    setEmail(acc.email);
                    setPassword("Metra2026!");
                  }}
                  className="btn-tactile flex items-center justify-between rounded-lg border border-[#2A211A]/10 bg-[#F3ECE0]/50 px-3 py-2 text-left hover:bg-[#EBE2D2]"
                >
                  <span className="font-medium text-[#2A211A]">{acc.label}</span>
                  <span className="font-mono text-[11px] text-[#5A4E42]">
                    {acc.email}
                  </span>
                </button>
              ))}
              <p className="pt-1 font-mono text-[11px] text-[#5A4E42]">
                Clave común piloto: <strong className="font-semibold text-[#2A211A]">Metra2026!</strong>
              </p>
            </div>
          </details>

          <div className="mt-4 border-t border-[#2A211A]/10 pt-4 text-xs leading-relaxed text-[#5A4E42]">
            <p>
              ¿Eres ciudadano? No necesitas cuenta ni contraseña para radicar o
              consultar tu trámite con código CUS.
            </p>
            <Link
              href="/"
              className="mt-2 inline-flex items-center gap-1.5 font-medium text-[#2A211A] hover:underline"
            >
              Ir a la ventanilla pública
              <ArrowRight className="size-4" strokeWidth={1.5} />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
