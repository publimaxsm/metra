import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Montserrat } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "METRA · Ventanilla Digital Interoperable — Estado Falcón",
  description:
    "Cero papel, cero esperas: trazabilidad total en un clic. Radicación ciudadana offline-first, código CUS con QR, Semáforo LOPA y API MIO.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "METRA Falcón",
  },
  icons: {
    icon: "/icon-192.svg",
    apple: "/icon-192.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2A211A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-VE"
      className={`${montserrat.variable} ${ibmMono.variable}`}
    >
      <body className="bg-terra-grid min-h-dvh text-[#2A211A] selection:bg-[#C69C6D]/35">
        <a href="#main-content" className="skip-link">
          Saltar al contenido principal
        </a>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
