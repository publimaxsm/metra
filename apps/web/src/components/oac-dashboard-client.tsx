"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, RefreshCw, Search, Send } from "lucide-react";
import type { LopaEvaluation, LopaStatus, TramiteFase } from "@metra/crypto";
import { InstitutionalSidebar, LopaBadge, SkeletonBlock } from "@/components/ui-primitives";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface OacCaseItem {
  id: number;
  cus: string;
  tipoPqrs: string;
  materia: string;
  municipio: string;
  asunto: string;
  dependenciaActual: string;
  fase: TramiteFase;
  escaladoDireccion: boolean;
  recaudosCount: number;
  lopa: LopaEvaluation;
}

interface OacResponse {
  metrics: {
    total: number;
    enPlazo: number;
    alerta: number;
    vencidos: number;
    derivacionMediaHoras: number;
  };
  items: OacCaseItem[];
}

const FASE_TEXT: Record<TramiteFase, string> = {
  recibido_oac: "Recibido en OAC",
  validacion: "Validación inicial",
  derivado_api: "Derivado vía API",
  en_evaluacion: "En evaluación técnica",
  respuesta_emitida: "Respuesta emitida",
};

export function OacDashboardClient({ user }: { user: SessionUser }) {
  const [data, setData] = useState<OacResponse | null>(null);
  const [estado, setEstado] = useState<"todos" | LopaStatus>("todos");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyCus, setBusyCus] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadCases = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (estado !== "todos") params.set("estado", estado);
    if (search.trim()) params.set("q", search.trim());

    const res = await fetch(`/api/v1/tramites?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as OacResponse;
      setData(json);
    }
    setLoading(false);
  }, [estado, search]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  const handleDerivar = async (cus: string, accion: "derivar" | "escalar") => {
    setBusyCus(cus);
    setToastMsg(null);
    const res = await fetch("/api/v1/derivaciones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cus, accion, destinoCodigo: "ENTE-SALUD-FAL" }),
    });
    if (res.ok) {
      setToastMsg(
        accion === "derivar"
          ? `Expediente ${cus} derivado vía API MIO a Secretaría de Salud (HTTP 200).`
          : `Expediente ${cus} escalado a Dirección General OAC.`
      );
      await loadCases();
    }
    setBusyCus(null);
  };

  return (
    <div className="bg-terra-grid flex min-h-dvh flex-col text-[#2A211A] lg:flex-row">
      <InstitutionalSidebar
        area="oac"
        userName={user.nombre}
        userDept={user.dependencia}
        badgeCount={data?.metrics.total}
      />

      <main
        id="main-content"
        className="flex min-w-0 flex-1 flex-col gap-5 p-5 sm:p-8"
      >
        {/* Cabecera */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-medium leading-tight text-[#2A211A]">
              Bandeja de trámites
            </h1>
            <p className="mt-1 text-[13px] text-[#5A4E42]">
              Oficina de Atención al Ciudadano · Gobernación del Estado Falcón ·
              18 analistas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/api/v1/datos-abiertos?format=csv"
              className="btn-tactile inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-4 text-[13px] font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
            >
              <Download className="size-4 text-[#5A4E42]" strokeWidth={1.5} />
              Exportar .CSV
            </a>
            <button
              type="button"
              onClick={() => void loadCases()}
              className="btn-tactile btn-primary-dark inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#2A211A] px-4 text-[13px] font-medium text-[#F3ECE0] hover:bg-[#3A2F26]"
            >
              <RefreshCw
                className={cn("size-4 text-[#C69C6D]", loading && "animate-spin")}
                strokeWidth={1.5}
              />
              Actualizar MIO
            </button>
          </div>
        </div>

        {/* 4 Stat Cards (solo cifras y comparación) */}
        <section
          aria-label="Indicadores Semáforo LOPA"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <article className="surface-card rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5A4E42]">
              <span className="size-2 rounded-full bg-[#245B3F]" aria-hidden="true" />
              En plazo LOPA
            </div>
            {data ? (
              <p className="mt-2 font-mono text-[28px] font-medium leading-none text-[#2A211A] tabular-nums">
                {data.metrics.enPlazo}
              </p>
            ) : (
              <SkeletonBlock className="mt-2 h-7 w-12" />
            )}
            <p className="mt-2 text-xs text-[#5A4E42]">
              Dentro del lapso legal de 15 días hábiles
            </p>
          </article>

          <article className="surface-card rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5A4E42]">
              <span className="size-2 rounded-full bg-[#945B12]" aria-hidden="true" />
              Alerta preventiva
            </div>
            {data ? (
              <p className="mt-2 font-mono text-[28px] font-medium leading-none text-[#2A211A] tabular-nums">
                {data.metrics.alerta}
              </p>
            ) : (
              <SkeletonBlock className="mt-2 h-7 w-12" />
            )}
            <p className="mt-2 text-xs text-[#5A4E42]">
              Vencen en menos de 48 horas hábiles
            </p>
          </article>

          <article className="surface-card rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5A4E42]">
              <span className="size-2 rounded-full bg-[#9E2F24]" aria-hidden="true" />
              Vencidos · Escalados
            </div>
            {data ? (
              <p className="mt-2 font-mono text-[28px] font-medium leading-none text-[#9E2F24] tabular-nums">
                {data.metrics.vencidos}
              </p>
            ) : (
              <SkeletonBlock className="mt-2 h-7 w-12" />
            )}
            <p className="mt-2 text-xs text-[#5A4E42]">
              Escalados a Dirección General OAC
            </p>
          </article>

          <article className="surface-card rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5A4E42]">
              <span className="size-2 rounded-full bg-[#C69C6D]" aria-hidden="true" />
              Derivación media API
            </div>
            {data ? (
              <p className="mt-2 font-mono text-[28px] font-medium leading-none text-[#2A211A] tabular-nums">
                {data.metrics.derivacionMediaHoras} h
              </p>
            ) : (
              <SkeletonBlock className="mt-2 h-7 w-16" />
            )}
            <p className="mt-2 text-xs text-[#5A4E42]">
              Meta &le; 24 h · Antes 5 a 9 días en papel
            </p>
          </article>
        </section>

        {/* Barra de filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#5A4E42]"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar CUS o municipio"
                aria-label="Buscar expedientes"
                className="h-9 w-full rounded-lg border border-[#2A211A]/15 bg-[#FDFBF7] pl-9 pr-3 text-[13px] text-[#2A211A] placeholder:text-[#7A6C5D] sm:w-64"
              />
            </div>

            {(
              [
                { id: "todos", label: "Todos" },
                { id: "verde", label: "En plazo" },
                { id: "amarillo", label: "Alerta" },
                { id: "rojo", label: "Vencidos" },
              ] as const
            ).map((f) => {
              const active = estado === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEstado(f.id)}
                  className={cn(
                    "btn-tactile h-9 rounded-lg px-3 text-xs",
                    active
                      ? "btn-primary-dark bg-[#2A211A] font-medium text-[#F3ECE0] hover:bg-[#3A2F26]"
                      : "border border-[#2A211A]/15 bg-[#FDFBF7] text-[#5A4E42] hover:bg-[#EBE2D2]"
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-xs text-[#5A4E42]">
            Ente piloto: Secretaría de Salud
          </span>
        </div>

        {toastMsg ? (
          <div
            role="status"
            className="rounded-xl border border-[#245B3F]/25 bg-[#E5F0E9] px-4 py-2.5 text-xs font-medium text-[#245B3F]"
          >
            {toastMsg}
          </div>
        ) : null}

        {/* Tabla de expedientes */}
        <div className="surface-card overflow-x-auto rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7]">
          <table className="w-full min-w-[880px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#2A211A]/10 bg-[#EBE2D2] font-mono text-[11px] text-[#5A4E42]">
                <th className="px-4 py-3 font-medium">CUS</th>
                <th className="px-4 py-3 font-medium">Tipo y materia</th>
                <th className="px-4 py-3 font-medium">Municipio</th>
                <th className="px-4 py-3 font-medium">Dependencia</th>
                <th className="px-4 py-3 font-medium">Fase actual</th>
                <th className="px-4 py-3 font-medium">Semáforo LOPA</th>
                <th className="px-4 py-3 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A211A]/10">
              {loading && !data ? (
                [0, 1, 2, 3, 4].map((row) => (
                  <tr key={row} aria-hidden="true">
                    <td className="px-4 py-3.5"><SkeletonBlock className="h-4 w-28" /></td>
                    <td className="px-4 py-3.5"><SkeletonBlock className="h-4 w-44" /></td>
                    <td className="px-4 py-3.5"><SkeletonBlock className="h-4 w-24" /></td>
                    <td className="px-4 py-3.5"><SkeletonBlock className="h-4 w-28" /></td>
                    <td className="px-4 py-3.5"><SkeletonBlock className="h-4 w-28" /></td>
                    <td className="px-4 py-3.5"><SkeletonBlock className="h-6 w-24" /></td>
                    <td className="px-4 py-3.5 text-right"><SkeletonBlock className="ml-auto h-8 w-20" /></td>
                  </tr>
                ))
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5A4E42]">
                    No hay expedientes que coincidan con el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => {
                  const yaDerivado =
                    item.fase === "derivado_api" ||
                    item.fase === "en_evaluacion" ||
                    item.fase === "respuesta_emitida";

                  return (
                    <tr
                      key={item.cus}
                      className="transition-colors hover:bg-[#F3ECE0]/60 focus-within:bg-[#F3ECE0]/70"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#2A211A]">
                        <Link
                          href={`/seguimiento?cus=${encodeURIComponent(item.cus)}`}
                          className="hover:underline"
                        >
                          {item.cus}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#2A211A]">
                          {item.tipoPqrs} · {item.materia}
                        </p>
                        <p className="max-w-[240px] truncate text-xs text-[#5A4E42]">
                          {item.asunto}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#5A4E42]">
                        {item.municipio}
                      </td>
                      <td className="px-4 py-3.5 text-[#5A4E42]">
                        {item.dependenciaActual}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3.5",
                          item.lopa.status === "rojo" && item.fase !== "respuesta_emitida"
                            ? "font-medium text-[#9E2F24]"
                            : "text-[#2A211A]"
                        )}
                      >
                        {FASE_TEXT[item.fase] ?? item.fase}
                      </td>
                      <td className="px-4 py-3.5">
                        <LopaBadge
                          status={item.lopa.status}
                          label={item.lopa.label}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {item.fase === "respuesta_emitida" ? (
                          <Link
                            href={`/comprobante/${encodeURIComponent(item.cus)}`}
                            className="btn-tactile inline-flex h-8 items-center rounded-lg border border-[#2A211A]/15 bg-[#FDFBF7] px-3 text-xs font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
                          >
                            Ver acuse
                          </Link>
                        ) : yaDerivado ? (
                          <span className="inline-flex h-8 items-center rounded-lg bg-[#E5F0E9] px-3 text-xs font-medium text-[#245B3F]">
                            Derivado
                          </span>
                        ) : item.lopa.status === "rojo" ? (
                          <button
                            type="button"
                            disabled={busyCus === item.cus}
                            onClick={() => void handleDerivar(item.cus, "escalar")}
                            className="btn-tactile inline-flex h-8 items-center rounded-lg bg-[#9E2F24] px-3 text-xs font-medium text-[#FDFBF7] hover:bg-[#84251C] disabled:opacity-60"
                          >
                            {busyCus === item.cus ? "Escalando..." : "Escalar"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyCus === item.cus}
                            onClick={() => void handleDerivar(item.cus, "derivar")}
                            className={cn(
                              "btn-tactile inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium disabled:opacity-60",
                              item.lopa.status === "amarillo"
                                ? "bg-[#C69C6D] text-[#2A211A] hover:bg-[#BA8F5F]"
                                : "btn-primary-dark bg-[#2A211A] text-[#F3ECE0] hover:bg-[#3A2F26]"
                            )}
                          >
                            <Send className="size-3.5" strokeWidth={1.5} />
                            {busyCus === item.cus ? "Enviando..." : "Despachar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="font-mono text-[11px] text-[#5A4E42]">
          Bitácora inmutable PostgreSQL · Sin datos personales en consultas
          públicas (Data Masking) · Estándar MIO-CNTI
        </p>
      </main>
    </div>
  );
}
