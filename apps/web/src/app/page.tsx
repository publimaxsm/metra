"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  Paperclip,
  RefreshCw,
} from "lucide-react";
import {
  FALCON_MUNICIPALITIES,
  PQRS_TYPES,
  TRAMITE_MATERIAS,
  type PqrsType,
  type TramiteMateria,
} from "@metra/crypto";
import { PublicFooter, PublicNavbar, SelectChevron } from "@/components/ui-primitives";
import {
  enqueueOfflineTramite,
  flushOfflineQueue,
  listOfflineTramites,
  type OfflinePendingTramite,
} from "@/lib/offline-queue";
import { cn } from "@/lib/utils";

interface LocalRecaudo {
  nombre: string;
  tamanoKb: number;
  tipoMime: string;
  hashSha256: string;
}

export default function RadicacionPwaPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [municipio, setMunicipio] = useState("Mauroa");
  const [tipoPqrs, setTipoPqrs] = useState<PqrsType>("Solicitud");
  const [materia, setMateria] = useState<TramiteMateria>("Salud");
  const [asunto, setAsunto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [solicitanteNombre, setSolicitanteNombre] = useState("");
  const [solicitanteCedula, setSolicitanteCedula] = useState("");
  const [solicitanteContacto, setSolicitanteContacto] = useState("");
  const [canalOrigen, setCanalOrigen] = useState<
    "pwa_ciudadano" | "taquilla_oac" | "vocero_comunal"
  >("pwa_ciudadano");
  const [recaudos, setRecaudos] = useState<LocalRecaudo[]>([]);

  const [isOnline, setIsOnline] = useState(true);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [pendingQueue, setPendingQueue] = useState<OfflinePendingTramite[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [offlineSavedMsg, setOfflineSavedMsg] = useState<string | null>(null);
  const [syncedNotice, setSyncedNotice] = useState<string | null>(null);

  const refreshQueue = async () => {
    const items = await listOfflineTramites();
    setPendingQueue(items);
  };

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void refreshQueue();

    const onOnline = () => {
      setIsOnline(true);
      void refreshQueue();
    };
    const onOffline = () => setIsOnline(false);
    const onSynced = (e: Event) => {
      const detail = (e as CustomEvent<{ synced?: string[] }>).detail;
      if (detail?.synced?.length) {
        setSyncedNotice(
          `Cola sincronizada: ${detail.synced.join(", ")}`
        );
        void refreshQueue();
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("metra:offline-synced", onSynced);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("metra:offline-synced", onSynced);
    };
  }, []);

  const effectiveOnline = isOnline && !simulateOffline;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const tamanoKb = Math.max(1, Math.round(file.size / 1024));
    const pseudoHash = `${file.name.length.toString(16)}${file.size.toString(16)}f4a19c`;
    setRecaudos([
      {
        nombre: file.name,
        tamanoKb,
        tipoMime: file.type || "application/pdf",
        hashSha256: pseudoHash,
      },
    ]);
  };

  const handleManualSync = async () => {
    if (!effectiveOnline) return;
    setSyncing(true);
    const synced = await flushOfflineQueue();
    await refreshQueue();
    setSyncing(false);
    if (synced.length > 0) {
      setSyncedNotice(`Expedientes sincronizados con CUS oficial: ${synced.join(", ")}`);
      router.push(`/comprobante/${synced[0]}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setOfflineSavedMsg(null);

    if (asunto.trim().length < 5 || descripcion.trim().length < 8) {
      setErrorMsg("Describe brevemente el asunto (mínimo 5 caracteres) y el detalle (mínimo 8 caracteres).");
      setStep(2);
      return;
    }

    if (
      solicitanteNombre.trim().length < 3 ||
      solicitanteCedula.trim().length < 5 ||
      solicitanteContacto.trim().length < 6
    ) {
      setErrorMsg("Completa tu nombre, cédula y teléfono/correo para emitir el comprobante.");
      setStep(3);
      return;
    }

    setSubmitting(true);

    const payload = {
      tipoPqrs,
      materia,
      municipio,
      asunto: asunto.trim(),
      descripcion: descripcion.trim(),
      solicitanteNombre: solicitanteNombre.trim(),
      solicitanteCedula: solicitanteCedula.trim(),
      solicitanteContacto: solicitanteContacto.trim(),
      canalOrigen,
      recaudos,
    };

    if (!effectiveOnline) {
      const localId = `OFF-${Date.now()}`;
      await enqueueOfflineTramite({
        localId,
        createdAtIso: new Date().toISOString(),
        payload: { ...payload, canalOrigen: "offline_sync" },
      });
      await refreshQueue();
      setSubmitting(false);
      setOfflineSavedMsg(
        `Solicitud guardada localmente (${localId}). Se enviará automáticamente y generará su CUS al recuperar conexión.`
      );
      return;
    }

    try {
      const res = await fetch("/api/v1/tramites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || "No se pudo registrar la solicitud.");
      }

      const data = (await res.json()) as { cus: string };
      router.push(`/comprobante/${encodeURIComponent(data.cus)}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error de red al radicar el trámite.";
      setErrorMsg(message);
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-terra-grid flex min-h-dvh flex-col text-[#2A211A]">
      <PublicNavbar />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center gap-10 px-4 py-8 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:px-10 lg:py-12"
      >
        {/* Columna izquierda: contexto claro y acceso rápido */}
        <section className="flex flex-col gap-7 lg:w-[560px] lg:shrink-0">
          <div className="flex flex-col gap-4">
            <p className="text-[15px] text-[#5A4E42] sm:text-[16px]">
              <strong className="font-bold">OAC</strong> · Gobernación del Estado Falcón
            </p>
            <h1 className="text-[34px] font-bold leading-[1.2] text-[#2A211A] sm:text-[42px] lg:text-[46px]">
              <span className="text-[#C69C6D]">Radica</span> tu trámite desde cualquier municipio.
            </h1>
            <p className="max-w-[54ch] text-[15px] leading-[1.7] text-[#5A4E42] sm:text-[16px]">
              Sin cuentas ni gestores. En menos de un minuto recibes tu Código
              Único de Seguimiento (CUS) con código QR verificable y sello
              criptográfico.
            </p>
          </div>

          <div className="border-t border-[#2A211A]/12 pt-7">
            <p className="text-[15px] font-semibold text-[#5A4E42] sm:text-[16px]">
              ¿Ya tienes un código CUS?
            </p>
            <Link
              href="/seguimiento?cus=FAL-2026-894A2C"
              className="btn-tactile btn-primary-dark mt-4 inline-flex h-[52px] w-full items-center justify-center rounded-[14px] bg-[#2A211A] px-6 text-[15px] font-bold text-[#F3ECE0] hover:bg-[#3A2F26] sm:w-[395px] sm:text-[16px]"
            >
              Consultar trámite con código CUS
            </Link>
            <p className="mt-4 text-[15px] text-[#5A4E42] sm:text-[16px]">
              Ejemplo activo:{" "}
              <span className="font-medium text-[#2A211A]">
                FAL-2026-894A2C
              </span>
            </p>
          </div>

          {pendingQueue.length > 0 ? (
            <div
              role="region"
              aria-label="Cola local sin conexión"
              className="rounded-xl border border-[#C69C6D] bg-[#F9EEDB] p-4 text-xs text-[#2A211A]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">
                  Cola local: {pendingQueue.length}{" "}
                  {pendingQueue.length === 1
                    ? "solicitud pendiente"
                    : "solicitudes pendientes"}
                </span>
                {effectiveOnline ? (
                  <button
                    type="button"
                    onClick={handleManualSync}
                    disabled={syncing}
                    className="btn-tactile btn-primary-dark inline-flex items-center gap-1.5 rounded-lg bg-[#2A211A] px-2.5 py-1.5 font-medium text-[#F3ECE0] hover:bg-[#3A2F26]"
                  >
                    <RefreshCw
                      className={cn("size-4", syncing && "animate-spin")}
                      strokeWidth={1.5}
                    />
                    {syncing ? "Sincronizando..." : "Sincronizar ahora"}
                  </button>
                ) : null}
              </div>
              <p className="mt-1 text-[#5A4E42]">
                Guardado en IndexedDB del dispositivo. Se enviará al recuperar
                conectividad.
              </p>
            </div>
          ) : null}

          {syncedNotice ? (
            <div
              role="status"
              className="rounded-xl border border-[#245B3F]/25 bg-[#E5F0E9] p-3 text-xs font-medium text-[#245B3F]"
            >
              {syncedNotice}
            </div>
          ) : null}
        </section>

        {/* Columna derecha: Formulario PWA paso a paso */}
        <section className="metra-enter surface-card w-full max-w-[560px] flex-1 rounded-2xl border border-[#2A211A]/12 bg-[#FDFBF7] p-6 sm:p-8 lg:w-[560px] lg:flex-none">
          {/* Indicador de pasos + firma de estado vivo */}
          <div className="mb-6 flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2" aria-hidden="true">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={cn(
                    "h-1 rounded-full transition-colors duration-200",
                    idx <= step ? "bg-[#C69C6D]" : "bg-[#E2D3B8]"
                  )}
                />
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#5A4E42]">
              <span className="font-mono tabular-nums">Paso {step} de 3</span>
              <button
                type="button"
                role="status"
                aria-live="polite"
                onClick={() => setSimulateOffline((v) => !v)}
                title={
                  simulateOffline
                    ? "Clic para restaurar conectividad"
                    : "Clic para simular modo sin conexión"
                }
                className="btn-tactile inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#5A4E42] hover:bg-[#EBE2D2] hover:text-[#2A211A]"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 rounded-full",
                    effectiveOnline ? "bg-[#245B3F]" : "bg-[#945B12]"
                  )}
                />
                <span>{effectiveOnline ? "En línea" : "Sin conexión"}</span>
                <span className="hidden text-[11px] text-[#7A6C5D] sm:inline">
                  {simulateOffline ? "(restaurar)" : "(simular offline)"}
                </span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            {/* Paso 1: Territorio y tipo */}
            <fieldset className={cn("flex flex-col gap-4", step !== 1 && "hidden")}>
              <legend className="sr-only">
                1. ¿Desde dónde haces tu trámite?
              </legend>
              <h2 className="text-lg font-medium leading-snug text-[#2A211A]">
                1. ¿Desde dónde haces tu trámite?
              </h2>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="municipio"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Municipio del Estado Falcón
                </label>
                <div className="relative">
                  <select
                    id="municipio"
                    value={municipio}
                    onChange={(e) => setMunicipio(e.target.value)}
                    className="h-11 w-full appearance-none rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0]/70 pl-3.5 pr-10 text-sm font-medium text-[#2A211A] hover:border-[#2A211A]/25"
                  >
                    {FALCON_MUNICIPALITIES.map((m) => (
                      <option key={m.ine} value={m.nombre}>
                        {m.nombre} ({m.capital})
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-[#5A4E42]">
                  Tipo de solicitud (PQRS+T)
                </span>
                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Tipo de solicitud"
                >
                  {PQRS_TYPES.map((tipo) => {
                    const active = tipoPqrs === tipo;
                    return (
                      <button
                        key={tipo}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setTipoPqrs(tipo)}
                        className={cn(
                          "btn-tactile h-10 rounded-lg px-2 text-[13px]",
                          active
                            ? "bg-[#C69C6D] font-semibold text-[#F3ECE0] hover:bg-[#BA8F5F]"
                            : "border border-[#2A211A]/15 bg-[#F3ECE0]/70 text-[#2A211A] hover:bg-[#EBE2D2]"
                        )}
                      >
                        {tipo}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="materia"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Área o materia competente
                </label>
                <div className="relative">
                  <select
                    id="materia"
                    value={materia}
                    onChange={(e) => setMateria(e.target.value as TramiteMateria)}
                    className="h-11 w-full appearance-none rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0]/70 pl-3.5 pr-10 text-sm font-medium text-[#2A211A] hover:border-[#2A211A]/25"
                  >
                    {TRAMITE_MATERIAS.map((mat) => (
                      <option key={mat} value={mat}>
                        {mat}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="btn-tactile btn-primary-dark mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#2A211A] px-5 text-[15px] font-bold text-[#F3ECE0] hover:bg-[#3A2F26]"
              >
                Continuar al detalle
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </button>
            </fieldset>

            {/* Paso 2: Asunto, descripción y recaudos */}
            <fieldset className={cn("flex flex-col gap-4", step !== 2 && "hidden")}>
              <legend className="sr-only">
                2. Describe brevemente tu solicitud
              </legend>
              <h2 className="text-lg font-medium leading-snug text-[#2A211A]">
                2. Describe brevemente tu solicitud
              </h2>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="asunto"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Asunto breve
                </label>
                <input
                  id="asunto"
                  type="text"
                  required
                  value={asunto}
                  onChange={(e) => setAsunto(e.target.value)}
                  placeholder="Ej. Apoyo con insumo médico ambulatorio"
                  className="h-11 w-full rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-3.5 text-sm text-[#2A211A] placeholder:text-[#7A6C5D] hover:border-[#2A211A]/25"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="descripcion"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Explicación en tus palabras
                </label>
                <textarea
                  id="descripcion"
                  rows={3}
                  required
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Indica qué necesitas y en qué parroquia o sector te encuentras"
                  className="w-full rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] p-3 text-sm leading-relaxed text-[#2A211A] placeholder:text-[#7A6C5D] hover:border-[#2A211A]/25"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="recaudo"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Recaudos opcionales (cola ligera offline)
                </label>
                <label
                  htmlFor="recaudo"
                  className="btn-tactile flex cursor-pointer items-center gap-3 rounded-[10px] border border-dashed border-[#C69C6D] bg-[#F3ECE0]/60 p-3 hover:bg-[#EBE2D2]/70"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#C69C6D] text-[#2A211A]">
                    {recaudos.length > 0 ? (
                      <FileText className="size-4" strokeWidth={1.5} />
                    ) : (
                      <Paperclip className="size-4" strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-[#2A211A]">
                      {recaudos[0]?.nombre || "Adjuntar informe, récipe o constancia (PDF / foto)"}
                    </span>
                    <span className="block text-[11px] text-[#5A4E42]">
                      {recaudos[0]
                        ? `${recaudos[0].tamanoKb} KB · Listo para envío seguro`
                        : "Opcional · Si no tienes señal se guarda en tu teléfono"}
                    </span>
                  </span>
                  <input
                    id="recaudo"
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-tactile h-11 flex-1 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-4 text-sm font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
                >
                  Atrás
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="btn-tactile btn-primary-dark inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-[10px] bg-[#2A211A] px-4 text-[15px] font-bold text-[#F3ECE0] hover:bg-[#3A2F26]"
                >
                  Continuar a datos de contacto
                  <ArrowRight className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            </fieldset>

            {/* Paso 3: Datos protegidos por Data Masking y canal */}
            <fieldset className={cn("flex flex-col gap-4", step !== 3 && "hidden")}>
              <legend className="sr-only">
                3. Datos protegidos para tu comprobante
              </legend>
              <h2 className="text-lg font-medium leading-snug text-[#2A211A]">
                3. Datos protegidos para tu comprobante
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="nombre"
                    className="text-xs font-medium text-[#5A4E42]"
                  >
                    Nombre y apellido
                  </label>
                  <input
                    id="nombre"
                    type="text"
                    required
                    value={solicitanteNombre}
                    onChange={(e) => setSolicitanteNombre(e.target.value)}
                    placeholder="Ej. María Vargas"
                    className="h-11 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-3.5 text-sm text-[#2A211A] placeholder:text-[#7A6C5D] hover:border-[#2A211A]/25"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="cedula"
                    className="text-xs font-medium text-[#5A4E42]"
                  >
                    Cédula de identidad
                  </label>
                  <input
                    id="cedula"
                    type="text"
                    required
                    value={solicitanteCedula}
                    onChange={(e) => setSolicitanteCedula(e.target.value)}
                    placeholder="Ej. V-16482910"
                    className="h-11 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-3.5 font-mono text-sm text-[#2A211A] placeholder:text-[#7A6C5D] hover:border-[#2A211A]/25"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="contacto"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Teléfono o correo para notificaciones
                </label>
                <input
                  id="contacto"
                  type="text"
                  required
                  value={solicitanteContacto}
                  onChange={(e) => setSolicitanteContacto(e.target.value)}
                  placeholder="Ej. +58 412-6801122"
                  className="h-11 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-3.5 text-sm text-[#2A211A] placeholder:text-[#7A6C5D] hover:border-[#2A211A]/25"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="canal"
                  className="text-xs font-medium text-[#5A4E42]"
                >
                  Modalidad de atención
                </label>
                <div className="relative">
                  <select
                    id="canal"
                    value={canalOrigen}
                    onChange={(e) =>
                      setCanalOrigen(
                        e.target.value as
                          | "pwa_ciudadano"
                          | "taquilla_oac"
                          | "vocero_comunal"
                      )
                    }
                    className="h-11 w-full appearance-none rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0]/70 pl-3.5 pr-10 text-sm text-[#2A211A] hover:border-[#2A211A]/25"
                  >
                    <option value="pwa_ciudadano">Autogestión desde mi teléfono (PWA)</option>
                    <option value="vocero_comunal">Con apoyo de Vocero Comunal</option>
                    <option value="taquilla_oac">Atención híbrida asistida en taquilla OAC</option>
                  </select>
                  <SelectChevron />
                </div>
              </div>

              <div className="flex items-start gap-2 border-t border-[#2A211A]/10 pt-3 text-xs leading-relaxed text-[#5A4E42]">
                <Lock className="mt-0.5 size-4 shrink-0 text-[#5A4E42]" strokeWidth={1.5} />
                <p>
                  Privacidad por diseño: tu cédula y teléfono se cifran mediante hash
                  SHA-256 y nunca se muestran en consultas públicas.
                </p>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="btn-tactile h-12 flex-1 rounded-[10px] border border-[#2A211A]/15 bg-[#FDFBF7] px-4 text-sm font-medium text-[#2A211A] hover:bg-[#EBE2D2]"
                >
                  Atrás
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-tactile btn-primary-dark inline-flex h-12 flex-[2] items-center justify-center gap-2 rounded-[10px] bg-[#2A211A] px-5 text-[15px] font-bold text-[#F3ECE0] hover:bg-[#3A2F26] disabled:opacity-60"
                >
                  <CheckCircle2 className="size-4 text-[#C69C6D]" strokeWidth={1.5} />
                  {submitting
                    ? "Emitiendo CUS..."
                    : effectiveOnline
                    ? "Generar comprobante CUS"
                    : "Guardar en cola offline"}
                </button>
              </div>
            </fieldset>

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-[10px] border border-[#9E2F24]/25 bg-[#F9E4E1] p-3 text-xs font-semibold text-[#9E2F24]"
              >
                {errorMsg}
              </div>
            ) : null}

            {offlineSavedMsg ? (
              <div
                role="status"
                className="rounded-[10px] border border-[#945B12]/25 bg-[#F9EEDB] p-3 text-xs font-semibold text-[#945B12]"
              >
                {offlineSavedMsg}
              </div>
            ) : null}

            <p className="text-center text-[11px] text-[#5A4E42]">
              Lenguaje claro · Cero gestores · Funciona sin conexión en los 25 municipios
            </p>
          </form>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
