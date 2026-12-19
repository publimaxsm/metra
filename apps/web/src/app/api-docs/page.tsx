"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { PublicFooter, PublicNavbar, SkeletonBlock } from "@/components/ui-primitives";

interface OpenApiSpec {
  openapi: string;
  info: { title: string; version: string; description: string };
  paths: Record<string, Record<string, { summary?: string }>>;
}

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);

  useEffect(() => {
    fetch("/api/v1/openapi.json")
      .then((res) => res.json() as Promise<OpenApiSpec>)
      .then(setSpec)
      .catch(() => {});
  }, []);

  return (
    <div className="bg-terra-grid flex min-h-dvh flex-col text-[#2A211A]">
      <PublicNavbar />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-6 px-4 py-8 sm:px-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-medium text-[#2A211A]">
              {spec?.info.title ?? "API RESTful de Interoperabilidad MIO"}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#5A4E42]">
              {spec?.info.description ??
                "Contratos OpenAPI 3.1.0 para interoperabilidad entre la OAC Coro, entes descentralizados y alcaldías del Estado Falcón."}
            </p>
          </div>

          <a
            href="/api/v1/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-tactile btn-primary-dark inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#2A211A] px-4 font-mono text-xs font-medium text-[#F3ECE0] hover:bg-[#3A2F26]"
          >
            Ver JSON OpenAPI 3.1
            <ExternalLink className="size-4 text-[#C69C6D]" strokeWidth={1.5} />
          </a>
        </div>

        <div className="flex flex-col gap-3">
          {spec
            ? Object.entries(spec.paths).map(([path, methods]) =>
                Object.entries(methods).map(([method, meta]) => (
                  <div
                    key={`${method}-${path}`}
                    className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] px-5 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="rounded-md bg-[#2A211A] px-2.5 py-1 font-mono text-xs font-medium uppercase text-[#C69C6D]">
                        {method}
                      </span>
                      <code className="font-mono text-sm font-medium text-[#2A211A]">
                        {path}
                      </code>
                    </div>
                    <p className="text-[13px] text-[#5A4E42]">{meta.summary}</p>
                  </div>
                ))
              )
            : [0, 1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  aria-hidden="true"
                  className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A211A]/12 bg-[#FDFBF7] px-5 py-4"
                >
                  <div className="flex items-center gap-3">
                    <SkeletonBlock className="h-6 w-14" />
                    <SkeletonBlock className="h-4 w-52" />
                  </div>
                  <SkeletonBlock className="h-3.5 w-48" />
                </div>
              ))}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
