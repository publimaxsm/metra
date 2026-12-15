"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { flushOfflineQueue } from "@/lib/offline-queue";

export function PwaRegister() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = async () => {
      const synced = await flushOfflineQueue();
      if (synced.length > 0) {
        window.dispatchEvent(
          new CustomEvent("metra:offline-synced", { detail: { synced } })
        );
      }
    };

    window.addEventListener("online", handleOnline);
    if (navigator.onLine) {
      void handleOnline();
    }

    if (!("serviceWorker" in navigator)) {
      return () => window.removeEventListener("online", handleOnline);
    }

    const previousScriptUrl = navigator.serviceWorker.controller?.scriptURL ?? null;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        const onVisibility = () => {
          if (document.visibilityState === "visible") {
            void registration.update();
          }
        };
        document.addEventListener("visibilitychange", onVisibility);
      })
      .catch(() => {
        // Ignore registration errors in unsupported contexts
      });

    const onControllerChange = () => {
      const nextUrl = navigator.serviceWorker.controller?.scriptURL ?? null;
      if (previousScriptUrl && nextUrl && previousScriptUrl === nextUrl) {
        setUpdateReady(true);
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "METRA_CONTENT_UPDATED") {
        setUpdateReady(true);
      }
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    navigator.serviceWorker.addEventListener("message", onMessage);

    return () => {
      window.removeEventListener("online", handleOnline);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-[#2A211A]/15 bg-[#2A211A] px-4 py-3 text-xs text-[#F3ECE0] shadow-lg"
    >
      <span>Nueva versión de METRA disponible</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="btn-tactile inline-flex items-center gap-1.5 rounded-lg bg-[#C69C6D] px-3 py-1.5 font-semibold text-[#2A211A]"
      >
        <RefreshCw className="size-3.5" strokeWidth={1.75} />
        Actualizar
      </button>
    </div>
  );
}
