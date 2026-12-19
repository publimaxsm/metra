"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileCheck2 } from "lucide-react";
import type { LopaEvaluation } from "@metra/crypto";
import {
  InstitutionalSidebar,
  LopaBadge,
  SelectChevron,
  SkeletonBlock,
} from "@/components/ui-primitives";
import type { SessionUser } from "@/lib/auth";
import { cn, formatShortDateUtc } from "@/lib/utils";

interface DerivacionItem {
  id: number;
  cus: string;
  origenCodigo: string;
  destinoCodigo: string;
  httpStatus: number;
  latenciaMs: number;
  payloadJson: Record<string, unknown>;
  acuseSuscerteHash: string | null;
  acuseCertificadoId: string | null;
  acuseEmitidoAt: string | null;
  acuseObservacion: string | null;
  createdAt: string;
  tramite: {
    tipoPqrs: string;
    materia: string;
    municipio: string;
    asunto: string;
    fase: string;
    recaudosCount: number;
    observacionPublica: string;
    lopa: LopaEvaluation | null;
  } | null;
}

export function EntePilotoClient({ user }: { user: SessionUser }) {
  const [items, setItems] = useState<DerivacionItem[]>([]);
  const [selectedCus, setSelectedCus] = useState<string>("");
  const [observacion, setObservacion] = useState(
    "Expediente validado por Dirección Regional de Salud. Entrega programada en el ambulatorio municipal."
  );
  const [estadoFinal, setEstadoFinal] = useState<"en_evaluacion" | "respuesta_emitida">(
    "respuesta_emitida"
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadDerivaciones = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/v1/derivaciones", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { items: DerivacionItem[] };
      setItems(json.items);
      if (json.items.length > 0 && !selectedCus) {
        setSelectedCus(json.items[0].cus);
        if (json.items[0].tramite?.observacionPublica) {
          setObservacion(json.items[0].tramite.observacionPublica);
        }
      }
    }
    setLoading(false);
  }, [selectedCus]);

  useEffect(() => {
    void loadDerivaciones();
  }, [loadDerivaciones]);

  const active = items.find((i) => i.cus === selectedCus) ?? items[0] ?? null;

  const handleEmitirAcuse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setSubmitting(true);
    setStatusMsg(null);
    const res = await fetch(
      `/api/v1/derivaciones/${encodeURIComponent(active.cus)}/acuse`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observacion, estadoFinal }),
      }
    );
    if (res.ok) {
      const body = (await res.json()) as {
        receipt?: { certificadoId?: string };
      };
      setStatusMsg(
        `Acuse electrónico emitido: ${body.receipt?.certificadoId ?? "SUSCERTE"}. La pantalla ciudadana ya refleja esta actualización.`
      );
      await loadDerivaciones();
    }
    setSubmitting(false);
  };

  return (
    <div className="bg-terra-grid flex min-h-dvh flex-col text-[#2A211A] lg:flex-row">
      <InstitutionalSidebar
        area="ente"
        userName={user.nombre}
        userDept={user.dependencia}
        badgeCount={items.length}
      />

      <main
        id="main-content"
        className="flex min-w-0 flex-1 flex-col gap-5 p-5 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-medium leading-tight text-[#2A211A]">
              Derivaciones interoperables
            </h1>
            <p className="mt-1 text-[13px] text-[#5A4E42]">
              Recepción certificada desde OAC Coro vía API RESTful MIO · SLA &le;
              24 h hábiles
            </p>
          </div>

          <span className="inline-flex items-center gap-2 rounded-lg border border-[#245B3F]/20 bg-[#E5F0E9] px-3 py-1.5 font-mono text-xs font-medium text-[#245B3F]">
            <span className="size-1.5 rounded-full bg-[#245B3F]" aria-hidden="true" />
            Nodo MIO activo · HTTP 200 · {active?.latenciaMs ?? 142} ms
          </span>
        </div>

        {statusMsg ? (
          <div
            role="status"
            className="rounded-xl border border-[#245B3F]/25 bg-[#E5F0E9] px-4 py-3 text-xs font-medium text-[#245B3F]"
          >
            {statusMsg}
          </div>
        ) : null}

        <div className="grid flex-1 gap-5 lg:grid-cols-[380px_1fr]">
          {/* Cola izquierda */}
          <section className="surface-card flex flex-col gap-3 rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-5">
            <h2 className="text-[15px] font-medium text-[#2A211A]">
              Expedientes entrantes ({items.length})
            </h2>

            {loading ? (
              <div className="flex flex-col gap-2.5" aria-busy="true">
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    aria-hidden="true"
                    className="flex flex-col gap-2 rounded-[10px] border border-[#2A211A]/10 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <SkeletonBlock className="h-3.5 w-28" />
                      <SkeletonBlock className="h-4 w-16" />
                    </div>
                    <SkeletonBlock className="h-3.5 w-48" />
                    <SkeletonBlock className="h-3 w-28" />
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <p className="text-xs text-[#5A4E42]">
                Sin expedientes derivados aún.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {items.map((item) => {
                  const isSelected = active?.cus === item.cus;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedCus(item.cus);
                        if (item.tramite?.observacionPublica) {
                          setObservacion(item.tramite.observacionPublica);
                        }
                        setStatusMsg(null);
                      }}
                      className={cn(
                        "btn-tactile flex w-full flex-col gap-1.5 rounded-[10px] border p-3.5 text-left",
                        isSelected
                          ? "border-[#C69C6D] bg-[#F3ECE0] ring-1 ring-[#C69C6D]/50"
                          : "border-[#2A211A]/10 bg-[#FDFBF7] hover:bg-[#F3ECE0]/60"
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-medium text-[#2A211A]">
                          {item.cus}
                        </span>
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[11px] font-medium",
                            item.acuseCertificadoId
                              ? "bg-[#EBE2D2] text-[#5A4E42]"
                              : "bg-[#E5F0E9] text-[#245B3F]"
                          )}
                        >
                          {item.acuseCertificadoId ? "Acuse emitido" : "Pendiente"}
                        </span>
                      </div>
                      <p className="truncate text-[13px] font-medium text-[#2A211A]">
                        {item.tramite
                          ? `${item.tramite.tipoPqrs} · ${item.tramite.asunto}`
                          : item.destinoCodigo}
                      </p>
                      <p className="text-xs text-[#5A4E42]">
                        {item.tramite?.municipio} ·{" "}
                        {item.tramite?.recaudosCount ?? 0} recaudos
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Detalle y firma derecha */}
          <section className="surface-card flex flex-col gap-5 rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] p-6">
            {loading && !active ? (
              <div className="flex flex-col gap-5" aria-busy="true">
                <div className="flex flex-col gap-2">
                  <SkeletonBlock className="h-6 w-44" />
                  <SkeletonBlock className="h-4 w-72 max-w-full" />
                </div>
                <SkeletonBlock className="h-16 w-full" />
                <SkeletonBlock className="h-40 w-full rounded-[10px]" />
              </div>
            ) : !active ? (
              <p className="text-sm text-[#5A4E42]">
                Selecciona un expediente para revisar su carga útil MIO y firmar
                el acuse SUSCERTE.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-mono text-xl font-medium text-[#2A211A]">
                      {active.cus}
                    </h2>
                    <p className="mt-0.5 text-sm text-[#5A4E42]">
                      {active.tramite?.asunto} · Municipio{" "}
                      {active.tramite?.municipio}
                    </p>
                  </div>
                  {active.tramite?.lopa ? (
                    <LopaBadge
                      status={active.tramite.lopa.status}
                      label={active.tramite.lopa.label}
                    />
                  ) : null}
                </div>

                <dl className="grid gap-4 border-y border-[#2A211A]/10 py-4 sm:grid-cols-4">
                  <div>
                    <dt className="text-[11px] text-[#5A4E42]">Origen</dt>
                    <dd className="mt-0.5 text-[13px] font-medium text-[#2A211A]">
                      {active.origenCodigo}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#5A4E42]">Recibido UTC</dt>
                    <dd className="mt-0.5 font-mono text-xs font-medium text-[#2A211A]">
                      {formatShortDateUtc(active.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#5A4E42]">Recaudos</dt>
                    <dd className="mt-0.5 text-[13px] font-medium text-[#2A211A]">
                      {active.tramite?.recaudosCount ?? 0} verificados
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#5A4E42]">Estándar firma</dt>
                    <dd className="mt-0.5 font-mono text-xs font-medium text-[#2A211A]">
                      {active.acuseCertificadoId || "SUSCERTE X.509"}
                    </dd>
                  </div>
                </dl>

                {/* Payload MIO */}
                <div className="rounded-[10px] bg-[#2A211A] p-4 text-[#F3ECE0]">
                  <p className="font-mono text-[11px] font-medium text-[#C69C6D]">
                    POST /api/v1/derivaciones · OpenAPI 3.1 · TLS 1.3
                  </p>
                  <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-[#F3ECE0]">
                    {JSON.stringify(active.payloadJson, null, 2)}
                  </pre>
                </div>

                {/* Formulario de acuse */}
                <form onSubmit={handleEmitirAcuse} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="obs-ente"
                      className="text-xs font-medium text-[#5A4E42]"
                    >
                      Observación técnica para el ciudadano (visible en seguimiento
                      público)
                    </label>
                    <textarea
                      id="obs-ente"
                      rows={3}
                      required
                      value={observacion}
                      onChange={(e) => setObservacion(e.target.value)}
                      className="w-full rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0]/60 p-3 text-[13px] leading-relaxed text-[#2A211A] hover:border-[#2A211A]/25"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="estado-acuse"
                        className="text-xs font-medium text-[#5A4E42]"
                      >
                        Transición de fase:
                      </label>
                      <div className="relative">
                        <select
                          id="estado-acuse"
                          value={estadoFinal}
                          onChange={(e) =>
                            setEstadoFinal(
                              e.target.value as "en_evaluacion" | "respuesta_emitida"
                            )
                          }
                          className="h-9 appearance-none rounded-lg border border-[#2A211A]/15 bg-[#FDFBF7] pl-3 pr-9 text-xs font-medium text-[#2A211A] hover:border-[#2A211A]/25"
                        >
                          <option value="en_evaluacion">3. En evaluación técnica</option>
                          <option value="respuesta_emitida">
                            4. Respuesta oficial emitida
                          </option>
                        </select>
                        <SelectChevron />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-tactile inline-flex h-11 items-center gap-2 rounded-[10px] bg-[#C69C6D] px-5 text-sm font-semibold text-[#2A211A] hover:bg-[#BA8F5F] disabled:opacity-60"
                    >
                      {active.acuseCertificadoId ? (
                        <CheckCircle2 className="size-4" strokeWidth={1.5} />
                      ) : (
                        <FileCheck2 className="size-4" strokeWidth={1.5} />
                      )}
                      {submitting
                        ? "Firmando..."
                        : "Emitir acuse firmado SUSCERTE"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
