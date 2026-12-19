"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BarChart3,
  ChevronDown,
  FileCode2,
  FileText,
  Inbox,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import type { LopaStatus } from "@metra/crypto";
import { MetraLogo } from "./metra-logo";
import { cn } from "@/lib/utils";

export function LopaBadge({
  status,
  label,
}: {
  status: LopaStatus;
  label: string;
}) {
  const styles: Record<LopaStatus, { bg: string; fg: string; dot: string }> = {
    verde: { bg: "bg-[#E5F0E9]", fg: "text-[#245B3F]", dot: "bg-[#245B3F]" },
    amarillo: { bg: "bg-[#F9EEDB]", fg: "text-[#945B12]", dot: "bg-[#945B12]" },
    rojo: { bg: "bg-[#F9E4E1]", fg: "text-[#9E2F24]", dot: "bg-[#9E2F24]" },
  };
  const s = styles[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums",
        s.bg,
        s.fg
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}

const PUBLIC_LINKS = [
  { href: "/", label: "Radicar trámite" },
  { href: "/seguimiento", label: "Consultar CUS" },
  { href: "/datos-abiertos", label: "Datos Abiertos" },
  { href: "/api-docs", label: "API OpenAPI" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#2A211A]/10 bg-[#FDFBF7]/95 backdrop-blur-sm safe-top-pad">
      <div className="border-b border-[#2A211A]/10 bg-[#F3ECE0]">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-1 px-4 py-2.5 text-center text-xs text-[#5A4E42] sm:flex-row sm:px-8 sm:text-left lg:px-10">
          <span>OAC · Gobernación del Estado Falcón</span>
          <span className="text-[11px] text-[#5A4E42]/80">
            METRA · Ventanilla Digital Interoperable
          </span>
        </div>
      </div>
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:px-8 lg:px-10">
        <div className="flex items-center">
          <Link
            href="/"
            className="flex items-center rounded-lg py-1 focus-visible:outline-2"
            aria-label="Inicio METRA"
          >
            <MetraLogo variant="espresso" height={18} />
          </Link>
        </div>

        <nav
          aria-label="Navegación pública"
          className="hidden items-center gap-7 md:flex"
        >
          {PUBLIC_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative inline-flex h-14 items-center text-sm transition-colors duration-150",
                  active
                    ? "font-medium text-[#2A211A]"
                    : "text-[#5A4E42] hover:text-[#2A211A]"
                )}
              >
                {item.label}
                {active ? (
                  <span
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#C69C6D]"
                    aria-hidden="true"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/acceso"
            className="group btn-tactile btn-primary-dark hidden h-9 items-center gap-2 rounded-[10px] bg-[#2A211A] px-4 text-[13px] font-medium text-[#F3ECE0] shadow-[0_1px_2px_rgba(42,33,26,0.12),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A2F26] sm:inline-flex"
          >
            <ShieldCheck className="size-4 text-[#C69C6D]" strokeWidth={1.5} />
            Acceso OAC
            <ArrowRight
              className="size-3.5 text-[#E2D3B8] transition-transform duration-150 group-hover:translate-x-0.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            className="btn-tactile inline-flex size-10 items-center justify-center rounded-[10px] border border-[#2A211A]/15 bg-[#F3ECE0] text-[#2A211A] md:hidden"
          >
            {menuOpen ? (
              <X className="size-4" strokeWidth={1.5} />
            ) : (
              <Menu className="size-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          aria-label="Menú móvil"
          className="border-t border-[#2A211A]/10 bg-[#FDFBF7] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {PUBLIC_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-sm",
                    active
                      ? "bg-[#EBE2D2] font-semibold text-[#2A211A]"
                      : "text-[#5A4E42]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/acceso"
              onClick={() => setMenuOpen(false)}
              className="btn-tactile btn-primary-dark mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2A211A] px-3 py-2.5 text-center text-sm font-medium text-[#F3ECE0] hover:bg-[#3A2F26]"
            >
              <ShieldCheck className="size-4 text-[#C69C6D]" strokeWidth={1.5} />
              Acceso institucional OAC
              <ArrowRight className="size-3.5 text-[#E2D3B8]" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer
      aria-label="Pie institucional"
      className="no-print mt-auto h-14 border-t border-[#2A211A]/10 bg-[#F3ECE0] safe-bottom-pad"
    />
  );
}

export function SelectChevron() {
  return (
    <ChevronDown
      className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-[#5A4E42]"
      strokeWidth={1.5}
      aria-hidden="true"
    />
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton-block", className)} />;
}

interface SidebarProps {
  area: "oac" | "ente";
  userName: string;
  userDept: string;
  badgeCount?: number;
}

export function InstitutionalSidebar({
  area,
  userName,
  userDept,
  badgeCount,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/acceso");
    router.refresh();
  };

  const navItems =
    area === "oac"
      ? [
          {
            href: "/oac",
            label: "Bandeja de trámites",
            icon: Inbox,
            count: badgeCount,
          },
          {
            href: "/ente-piloto",
            label: "Monitor Ente Piloto",
            icon: Activity,
          },
          {
            href: "/seguimiento",
            label: "Consulta pública CUS",
            icon: Search,
          },
          {
            href: "/datos-abiertos",
            label: "Datos Abiertos",
            icon: BarChart3,
          },
          {
            href: "/api-docs",
            label: "Especificación MIO",
            icon: FileCode2,
          },
        ]
      : [
          {
            href: "/ente-piloto",
            label: "Derivaciones recibidas",
            icon: Inbox,
            count: badgeCount,
          },
          {
            href: "/oac",
            label: "Mesa OAC Coro",
            icon: FileText,
          },
          {
            href: "/datos-abiertos",
            label: "Datos Abiertos",
            icon: BarChart3,
          },
          {
            href: "/api-docs",
            label: "API OpenAPI 3.1",
            icon: FileCode2,
          },
        ];

  return (
    <aside className="flex w-full flex-col justify-between bg-[#2A211A] p-5 text-[#F3ECE0] lg:min-h-dvh lg:w-[252px] lg:shrink-0 lg:p-6">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" aria-label="Inicio METRA">
            <MetraLogo variant="hueso" height={17} />
          </Link>
          <span className="rounded-md bg-[#3A2F26] px-2 py-1 font-mono text-[11px] font-semibold text-[#C69C6D]">
            {area === "oac" ? "OAC" : "SALUD"}
          </span>
        </div>

        <nav aria-label="Panel institucional" className="mt-1 flex flex-col gap-1">
          <p className="px-3 pb-2 pt-2 text-[11px] font-medium text-[#A89C8E]">
            {area === "oac" ? "Operación regional" : "Ente descentralizado piloto"}
          </p>
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "btn-tactile flex h-9 items-center justify-between rounded-lg px-3 text-[13px]",
                  active
                    ? "border border-[#F3ECE0]/15 bg-[#3A2F26] font-medium text-[#F3ECE0]"
                    : "text-[#E2D3B8] hover:bg-[#3A2F26]/60"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="size-4 shrink-0 text-[#C69C6D]" strokeWidth={1.5} />
                  {item.label}
                </span>
                {typeof item.count === "number" ? (
                  <span className="font-mono text-xs font-medium text-[#C69C6D] tabular-nums">
                    {item.count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-[#F3ECE0]/12 pt-4">
        <div className="px-1">
          <p className="truncate text-[13px] font-medium text-[#F3ECE0]">
            {userName}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[#C69C6D]">
            {userDept}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="btn-tactile flex h-9 items-center justify-center gap-2 rounded-lg border border-[#F3ECE0]/20 bg-transparent px-3 text-xs font-medium text-[#E2D3B8] hover:bg-[#3A2F26]"
        >
          <LogOut className="size-4" strokeWidth={1.5} />
          {loggingOut ? "Cerrando sesión..." : "Cerrar sesión segura"}
        </button>
      </div>
    </aside>
  );
}
