"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Lock, Search, ShieldCheck } from "lucide-react";
import type { LopaEvaluation, TramiteFase } from "@metra/crypto";
import { PublicNavbar } from "@/components/ui-primitives";
import { cn, formatShortDateUtc } from "@/lib/utils";

interface TrackingEvent {
  id: number;
  fase: string;
  titulo: string;
  detallePublico: string;
  hashTruncado: string;
  createdAt: string;
}

interface EstatusResponse {
  cus: string;
  tipoPqrs: string;
  materia: string;
  municipio: string;
  municipioIne: string;
  dependenciaActual: string;
  fase: TramiteFase;
  faseLabel: string;
  observacionPublica: string;
  hmacValido: boolean;
  hmacTruncado: string;
  timestampUtc: number;
  lopa: LopaEvaluation;
  eventos: TrackingEvent[];
  dataMaskingActivo: boolean;
  updatedAt: string;
}

const ORDERED_STAGES: Array<{ key: TramiteFase; title: string; fallback: string }> = [
  {
    key: "recibido_oac",
    title: "1. Recibido en OAC Coro",
    fallback: "Comprobante emitido en menos de 1 minuto",
  },
  {
    key: "derivado_api",
    title: "2. Derivado vía API MIO",
    fallback: "Transferencia certificada hacia ente competente",
  },
  {
    key: "en_evaluacion",
    title: "3. En evaluación técnica",
    fallback: "Revisión de recaudos por el ente ejecutor",
  },
  {
    key: "respuesta_emitida",
    title: "4. Respuesta oficial emitida",
    fallback: "Acuse firmado SUSCERTE y notificación ciudadana",
  },
];

function stageIndex(fase: TramiteFase): number {
  if (fase === "recibido_oac" || fase === "validacion") return 0;
  if (fase === "derivado_api") return 1;
  if (fase === "en_evaluacion") return 2;
  return 3;
}

export function SeguimientoClient({ initialCus }: { initialCus?: string }) {
  const [query, setQuery] = useState(initialCus?.trim() || "FAL-2026-894A2C");
  const [data, setData] = useState<EstatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = async (cusToSearch: string) => {
    const clean = cusToSearch.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/tramites/${encodeURIComponent(clean)}/estatus`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || `No se encontró el código ${clean}.`);
      }
      const json = (await res.json()) as EstatusResponse;
      setData(json);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Error al consultar estatus.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchStatus(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchStatus(query);
  };

  const currentIdx = data ? stageIndex(data.fase) : 0;

  return (
    <div className="min-h-dvh bg-[#F3ECE0] text-[#2A211A]">
      <PublicNavbar subtitle="Consulta pública en tiempo real" />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[680px] flex-col gap-5 px-4 py-6 safe-bottom-pad sm:py-10"
      >
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] font-semibold leading-tight text-[#2A211A] sm:text-[32px]">
            Seguimiento de expediente
          </h1>
          <p className="text-sm text-[#5A4E42]">
            Consulta pública en menos de 2 segundos usando tu Código Único de
            Seguimiento (CUS).
          </p>
        </div>

        {/* Buscador */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <label htmlFor="cus-search" className="sr-only">
            Código Único de Seguimiento
          </label>
          <input
            id="cus-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
            placeholder="Ej. FAL-2026-894A2C"
            className="h-12 flex-1 rounded-[10px] border border-[#2A211A]/20 bg-[#FDFBF7] px-3.5 font-mono text-sm font-semibold text-[#2A211A]"
          />
          <button
            type="submit"
            disabled={loading}
            className="btn-tactile inline-flex h-12 items-center gap-2 rounded-[10px] bg-[#C69C6D] px-5 text-sm font-semibold text-[#2A211A]"
          >
            <Search className="size-4" strokeWidth={1.75} />
            Buscar
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A4E42]">
          <span>Ejemplos activos:</span>
          {["FAL-2026-894A2C", "FAL-2026-3B6C9A", "FAL-2026-51B9E2", "FAL-2026-D2E815"].map(
            (sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  void fetchStatus(sample);
                }}
                className="btn-tactile rounded-md border border-[#2A211A]/15 bg-[#FDFBF7] px-2.5 py-1 font-mono text-[11px] font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
              >
                {sample}
              </button>
            )
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#2A211A]/15 bg-[#FDFBF7] p-8 text-center text-sm text-[#5A4E42]">
            Consultando trazabilidad criptográfica...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#9E2F24]/25 bg-[#F9E4E1] p-6 text-sm font-medium text-[#9E2F24]"
          >
            {error}
          </div>
        ) : data ? (
          <div className="metra-enter flex flex-col gap-4">
            {/* Tarjeta Espresso Estado Principal */}
            <section className="rounded-2xl bg-[#2A211A] p-6 text-[#F3ECE0]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#C69C6D]">
                  <ShieldCheck className="size-3.5" strokeWidth={1.75} />
                  {data.hmacValido
                    ? "EXPEDIENTE VERIFICADO · DATOS PROTEGIDOS"
                    : "EXPEDIENTE REGISTRADO"}
                </span>
                <Link
                  href={`/comprobante/${encodeURIComponent(data.cus)}`}
                  className="font-mono text-[11px] text-[#E2D3B8] underline underline-offset-4 hover:text-[#F3ECE0]"
                >
                  Ver ticket QR
                </Link>
              </div>

              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#F3ECE0]">
                {data.cus}
              </p>
              <p className="mt-1 text-sm text-[#E2D3B8]">
                {data.tipoPqrs} · {data.materia} &nbsp;·&nbsp; Municipio{" "}
                {data.municipio} &nbsp;·&nbsp; {data.dependenciaActual}
              </p>

              {/* Progreso LOPA */}
              <div className="mt-5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#F3ECE0]">
                    Plazo legal LOPA · Día{" "}
                    <span className="font-mono tabular-nums">
                      {data.lopa.diasTranscurridos}
                    </span>{" "}
                    de {data.lopa.diasPlazo}
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      data.lopa.status === "verde"
                        ? "text-[#86D1A6]"
                        : data.lopa.status === "amarillo"
                        ? "text-[#F5C16C]"
                        : "text-[#F59B92]"
                    )}
                  >
                    ● {data.lopa.label}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#3A2F26]">
                  <div
                    className="h-full rounded-full bg-[#C69C6D] transition-[width] duration-300"
                    style={{ width: `${data.lopa.porcentaje}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Línea de tiempo ciudadana */}
            <section className="rounded-2xl border border-[#2A211A]/15 bg-[#FDFBF7] p-6">
              <h2 className="text-base font-semibold text-[#2A211A]">
                Recorrido del expediente
              </h2>

              <ol className="mt-4 flex flex-col gap-3">
                {ORDERED_STAGES.map((stage, idx) => {
                  const done = idx < currentIdx || (idx === 3 && data.fase === "respuesta_emitida");
                  const active = idx === currentIdx && !(idx === 3 && data.fase === "respuesta_emitida");
                  const matchedEvent = [...data.eventos]
                    .reverse()
                    .find((ev) =>
                      idx === 0
                        ? ev.fase === "recibido_oac" || ev.fase === "validacion"
                        : ev.fase === stage.key
                    );

                  return (
                    <li
                      key={stage.key}
                      className={cn(
                        "flex items-start gap-3 rounded-xl px-3 py-2.5",
                        active
                          ? "border border-[#C69C6D] bg-[#F3ECE0]"
                          : "border border-transparent"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px]",
                          done
                            ? "bg-[#245B3F] text-[#FDFBF7]"
                            : active
                            ? "border-2 border-[#2A211A] bg-[#C69C6D] text-[#2A211A]"
                            : "bg-[#E2D3B8] text-[#5A4E42]"
                        )}
                      >
                        {done ? <Check className="size-3" strokeWidth={2.5} /> : null}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-[13px]",
                            done || active
                              ? "font-semibold text-[#2A211A]"
                              : "font-medium text-[#7A6C5D]"
                          )}
                        >
                          {stage.title}
                          {active ? " (Actual)" : ""}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#5A4E42]">
                          {matchedEvent
                            ? `${formatShortDateUtc(matchedEvent.createdAt)} · ${matchedEvent.detallePublico}`
                            : stage.fallback}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {data.observacionPublica ? (
                <div className="mt-4 rounded-xl bg-[#F3ECE0] p-3.5 text-xs text-[#2A211A]">
                  <span className="font-semibold">Última actualización oficial: </span>
                  <span className="text-[#5A4E42]">{data.observacionPublica}</span>
                </div>
              ) : null}
            </section>

            {/* Privacidad por diseño */}
            <div className="flex items-start gap-2.5 rounded-xl bg-[#EBE2D2] p-3.5 text-xs leading-relaxed text-[#5A4E42]">
              <Lock className="mt-0.5 size-4 shrink-0 text-[#2A211A]" strokeWidth={1.75} />
              <p>
                <strong className="text-[#2A211A]">Privacidad por diseño (Data Masking):</strong>{" "}
                Tu cédula, teléfono y anexos médicos están cifrados en PostgreSQL y
                nunca se exponen en consultas públicas. Sello:{" "}
                <code className="font-mono text-[#2A211A]">{data.hmacTruncado}</code>.
              </p>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
