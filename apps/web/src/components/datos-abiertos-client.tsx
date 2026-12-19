"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileCode2 } from "lucide-react";
import { PublicFooter, PublicNavbar } from "@/components/ui-primitives";
import { cn } from "@/lib/utils";

interface DatosAbiertosPayload {
  licencia: string;
  actualizadoUtc: string;
  indicadores: {
    cumplimientoLopaPct: number;
    metaLopaPct: number;
    reduccionTrasladosPct: number;
    tiempoMedioDerivacionHoras: number;
    totalExpedientesVivos: number;
  };
  serieMensual: Array<{ mes: string; enPlazo: number; destacado?: boolean }>;
  topMunicipios: Array<{ municipio: string; solicitudes: number }>;
}

export function DatosAbiertosClient() {
  const [data, setData] = useState<DatosAbiertosPayload | null>(null);

  useEffect(() => {
    fetch("/api/v1/datos-abiertos", { cache: "no-store" })
      .then((res) => res.json() as Promise<DatosAbiertosPayload>)
      .then(setData)
      .catch(() => {});
  }, []);

  const maxBar = data
    ? Math.max(...data.serieMensual.map((s) => s.enPlazo), 1)
    : 218;
  const maxMuni = data
    ? Math.max(...data.topMunicipios.map((m) => m.solicitudes), 1)
    : 412;

  return (
    <div className="flex min-h-dvh flex-col bg-[#F3ECE0] text-[#2A211A]">
      <PublicNavbar />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-6 px-4 py-7 sm:px-8 lg:px-12 lg:py-9"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight text-[#2A211A]">
              Transparencia activa en el Estado Falcón
            </h1>
            <p className="mt-1 text-sm text-[#5A4E42]">
              Indicadores agregados y anonimizados de los 25 municipios ·
              Contraloría social abierta
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/api/v1/datos-abiertos?format=csv"
              className="btn-tactile inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#2A211A] px-4 text-[13px] font-semibold text-[#F3ECE0]"
            >
              <Download className="size-4 text-[#C69C6D]" strokeWidth={1.75} />
              Descargar .CSV
            </a>
            <a
              href="/api/v1/datos-abiertos?format=json"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-tactile inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#2A211A]/20 bg-[#FDFBF7] px-4 text-[13px] font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
            >
              Descargar .JSON
            </a>
            <Link
              href="/api-docs"
              className="btn-tactile inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#2A211A]/20 bg-[#FDFBF7] px-4 font-mono text-xs font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
            >
              <FileCode2 className="size-4 text-[#5A4E42]" strokeWidth={1.75} />
              OpenAPI 3.1
            </Link>
          </div>
        </div>

        {/* 3 KPI Cards */}
        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <p className="text-[13px] font-semibold text-[#5A4E42]">
              Cumplimiento de plazos LOPA
            </p>
            <p className="mt-2 font-mono text-[32px] font-semibold leading-none text-[#2A211A] tabular-nums">
              {data ? `${data.indicadores.cumplimientoLopaPct}%` : "84.4%"}
            </p>
            <p className="mt-2 text-xs font-semibold text-[#245B3F]">
              Meta &ge; 80% · Antes sin control automatizado
            </p>
          </article>

          <article className="rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <p className="text-[13px] font-semibold text-[#5A4E42]">
              Reducción de traslados a Coro
            </p>
            <p className="mt-2 font-mono text-[32px] font-semibold leading-none text-[#2A211A] tabular-nums">
              {data ? `${data.indicadores.reduccionTrasladosPct}%` : "-62%"}
            </p>
            <p className="mt-2 text-xs text-[#5A4E42]">
              Consultas remotas activas en 25 municipios
            </p>
          </article>

          <article className="rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <p className="text-[13px] font-semibold text-[#5A4E42]">
              Tiempo medio de derivación API
            </p>
            <p className="mt-2 font-mono text-[32px] font-semibold leading-none text-[#2A211A] tabular-nums">
              {data ? `${data.indicadores.tiempoMedioDerivacionHoras} h` : "6.4 h"}
            </p>
            <p className="mt-2 text-xs text-[#5A4E42]">
              Antes 5 a 9 días hábiles en valijas de papel
            </p>
          </article>
        </section>

        {/* Asimetría: 1 Gráfico Principal (64%) + 1 Lista Municipal (36%) */}
        <section className="grid gap-5 lg:grid-cols-[1fr_420px]">
          <article className="flex flex-col justify-between gap-6 rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#2A211A]">
                  Trámites atendidos dentro del plazo LOPA (2026)
                </h2>
                <p className="mt-0.5 text-xs text-[#5A4E42]">
                  Expedientes cerrados en verde o amarillo por mes · Serie anual
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5A4E42]">
                <span className="size-2 rounded-full bg-[#C69C6D]" aria-hidden="true" />
                Mes actual destacado
              </span>
            </div>

            <div className="grid h-72 grid-cols-12 items-end gap-2 pt-4 sm:gap-3">
              {(data?.serieMensual ?? []).map((bar) => {
                const heightPct = Math.max(14, Math.round((bar.enPlazo / maxBar) * 100));
                return (
                  <div
                    key={bar.mes}
                    className="flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <span
                      className={cn(
                        "font-mono text-[11px] tabular-nums",
                        bar.destacado
                          ? "font-semibold text-[#2A211A]"
                          : "text-[#5A4E42]"
                      )}
                    >
                      {bar.enPlazo}
                    </span>
                    <div
                      className={cn(
                        "w-full rounded-t-md transition-[height] duration-300",
                        bar.destacado ? "bg-[#C69C6D]" : "bg-[#E2D3B8]"
                      )}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span
                      className={cn(
                        "font-mono text-[11px]",
                        bar.destacado
                          ? "font-semibold text-[#2A211A]"
                          : "text-[#5A4E42]"
                      )}
                    >
                      {bar.mes}
                    </span>
                  </div>
                );
              })}
            </div>
          </article>

          <article className="flex flex-col justify-between gap-5 rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-6">
            <div>
              <h2 className="text-base font-semibold text-[#2A211A]">
                Adopción digital por municipio
              </h2>
              <p className="mt-0.5 text-xs text-[#5A4E42]">
                Solicitudes con CUS activo · Últimos 30 días
              </p>

              <ul className="mt-5 flex flex-col gap-4">
                {(data?.topMunicipios ?? []).map((item) => {
                  const pct = Math.max(12, Math.round((item.solicitudes / maxMuni) * 100));
                  return (
                    <li key={item.municipio} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-[#2A211A]">
                          {item.municipio}
                        </span>
                        <span className="font-mono font-semibold text-[#2A211A] tabular-nums">
                          {item.solicitudes}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EBE2D2]">
                        <div
                          className="h-full rounded-full bg-[#C69C6D]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="rounded-lg bg-[#F3ECE0] p-3 text-xs text-[#5A4E42]">
              Licencia de Datos Abiertos · Cero datos personales ·{" "}
              {data ? `${data.indicadores.totalExpedientesVivos} expedientes vivos` : "En vivo"}
            </div>
          </article>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
