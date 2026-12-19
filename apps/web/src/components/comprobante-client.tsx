"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Printer,
  Share2,
  ShieldCheck,
} from "lucide-react";
import type { LopaEvaluation } from "@metra/crypto";
import { MetraLogo } from "@/components/metra-logo";
import { LopaBadge, PublicFooter, PublicNavbar, SkeletonBlock } from "@/components/ui-primitives";
import { formatShortDateUtc } from "@/lib/utils";

interface ComprobanteData {
  cus: string;
  tipoPqrs: string;
  materia: string;
  municipio: string;
  municipioIne: string;
  dependenciaActual: string;
  timestampUtc: number;
  radicadoIso: string;
  hmacTruncado: string;
  hmacValido: boolean;
  verificationUrl: string;
  qrDataUrl: string;
  lopa: LopaEvaluation;
  recaudosCount: number;
}

export function ComprobanteClient({ cus }: { cus: string }) {
  const [data, setData] = useState<ComprobanteData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/tramites/${encodeURIComponent(cus)}/comprobante`)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error || "Comprobante no encontrado.");
        }
        return res.json() as Promise<ComprobanteData>;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error cargando comprobante.");
        }
      });

    return () => {
      active = false;
    };
  }, [cus]);

  const handlePrintPdf = () => {
    window.print();
  };

  const whatsappHref = data
    ? `https://wa.me/?text=${encodeURIComponent(
        `Comprobante METRA Falcón\nCUS: ${data.cus}\nMunicipio: ${data.municipio}\nTipo: ${data.tipoPqrs} · ${data.materia}\nConsulta en vivo: ${data.verificationUrl}`
      )}`
    : "#";

  return (
    <div className="bg-terra-grid flex min-h-dvh flex-col text-[#2A211A]">
      <PublicNavbar />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[540px] flex-1 flex-col gap-5 px-4 py-6 sm:py-10"
      >
        <div className="no-print flex items-center justify-between">
          <Link
            href="/"
            className="btn-tactile inline-flex items-center gap-1.5 text-sm font-medium text-[#2A211A] hover:text-[#5A4E42]"
          >
            <ArrowLeft className="size-4" strokeWidth={1.5} />
            Nueva solicitud
          </Link>
          <span className="font-mono text-xs text-[#5A4E42]">
            Comprobante oficial
          </span>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#9E2F24]/25 bg-[#F9E4E1] p-6 text-sm text-[#9E2F24]"
          >
            <p className="font-medium">{error}</p>
            <Link
              href="/seguimiento"
              className="mt-3 inline-flex font-medium text-[#2A211A] underline"
            >
              Ir al buscador por CUS
            </Link>
          </div>
        ) : !data ? (
          <div
            aria-busy="true"
            aria-label="Cargando comprobante oficial"
            className="surface-card flex flex-col gap-5 rounded-2xl border border-[#2A211A]/12 bg-[#FDFBF7] p-6"
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="h-3.5 w-28" />
            </div>
            <div className="flex flex-col gap-2">
              <SkeletonBlock className="h-3 w-40" />
              <SkeletonBlock className="h-8 w-52" />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-1 flex-col gap-3">
                <SkeletonBlock className="h-4 w-44" />
                <SkeletonBlock className="h-4 w-36" />
                <SkeletonBlock className="h-4 w-32" />
              </div>
              <SkeletonBlock className="size-28 shrink-0 rounded-xl" />
            </div>
            <hr className="border-[#2A211A]/10" />
            <SkeletonBlock className="h-4 w-64" />
          </div>
        ) : (
          <div className="metra-enter flex flex-col gap-4">
            {/* Tarjeta Comprobante Oficial */}
            <article className="print-card surface-card overflow-hidden rounded-2xl border border-[#2A211A]/12 bg-[#FDFBF7]">
              <div className="flex flex-col gap-5 p-6">
                <div className="flex items-center justify-between gap-3">
                  <MetraLogo variant="espresso" height={15} />
                  <span className="font-mono text-[11px] text-[#5A4E42]">
                    OAC Falcón · PQRS+T
                  </span>
                </div>

                <div>
                  <p className="text-xs text-[#5A4E42]">
                    Código Único de Seguimiento
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-medium tracking-tight text-[#2A211A] sm:text-[26px]">
                    {data.cus}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dl className="flex flex-col gap-2.5 text-[13px]">
                    <div>
                      <dt className="text-[11px] text-[#5A4E42]">Tipo y materia</dt>
                      <dd className="font-medium text-[#2A211A]">
                        {data.tipoPqrs} · {data.materia}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#5A4E42]">Municipio origen</dt>
                      <dd className="font-medium text-[#2A211A]">
                        {data.municipio} (INE {data.municipioIne})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#5A4E42]">Radicado UTC</dt>
                      <dd className="font-mono text-xs text-[#2A211A]">
                        {formatShortDateUtc(data.radicadoIso)}
                      </dd>
                    </div>
                    <div className="pt-0.5">
                      <LopaBadge status={data.lopa.status} label={data.lopa.label} />
                    </div>
                  </dl>

                  <div className="shrink-0 rounded-xl border border-[#C69C6D] bg-[#FDFBF7] p-2">
                    <img
                      src={data.qrDataUrl}
                      alt={`Código QR de verificación pública para ${data.cus}`}
                      width={112}
                      height={112}
                      className="size-28 rounded"
                    />
                  </div>
                </div>

                <hr className="border-[#2A211A]/10" />

                <div className="pt-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#2A211A]">
                    <ShieldCheck className="size-4 text-[#245B3F]" strokeWidth={1.5} />
                    <span>
                      Sello HMAC-SHA256 ·{" "}
                      {data.hmacValido ? "Integridad verificada" : "En revisión"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#5A4E42]">
                    {data.hmacTruncado} · Validez jurídica sin sello húmedo
                  </p>
                </div>
              </div>
            </article>

            <div className="no-print border-t border-[#2A211A]/10 px-1 pt-4 text-xs leading-relaxed text-[#5A4E42]">
              <p className="font-medium text-[#2A211A]">
                Atención asistida en taquilla OAC
              </p>
              <p className="mt-1">
                Imprime o guarda este comprobante QR para que tú o tus familiares
                consulten el avance desde cualquier teléfono sin volver a Coro.
              </p>
            </div>

            <div className="no-print flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="btn-tactile btn-primary-dark inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#2A211A] px-5 text-sm font-medium text-[#F3ECE0] hover:bg-[#3A2F26]"
              >
                <Printer className="size-4 text-[#C69C6D]" strokeWidth={1.5} />
                Descargar o imprimir comprobante PDF
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#C69C6D] px-4 text-[13px] font-semibold text-[#2A211A] hover:bg-[#BA8F5F]"
                >
                  <Share2 className="size-4" strokeWidth={1.5} />
                  Enviar WhatsApp
                </a>
                <Link
                  href={`/seguimiento?cus=${encodeURIComponent(data.cus)}`}
                  className="btn-tactile inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-4 text-[13px] font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
                >
                  Ver seguimiento
                  <ArrowRight className="size-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
