import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "METRA — API RESTful de Interoperabilidad MIO-CNTI",
      version: "1.0.0",
      description:
        "Especificación oficial de interoperabilidad para la Ventanilla Digital METRA (Oficina de Atención al Ciudadano del Estado Falcón · UCAB-CAF). Implementa protocolo CUS HMAC-SHA256, Semáforo Legal LOPA, Data Masking en consultas públicas y acuses electrónicos SUSCERTE.",
    },
    servers: [{ url: origin, description: "Nodo METRA OAC Coro" }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    paths: {
      "/api/v1/health": {
        get: {
          summary: "Estado del nodo API MIO y base de datos PostgreSQL",
          responses: { "200": { description: "Nodo operativo" } },
        },
      },
      "/api/v1/tramites": {
        post: {
          summary: "Radicar nueva solicitud ciudadana PQRS+T (genera CUS + HMAC-SHA256 + QR)",
          responses: {
            "201": { description: "CUS emitido en <= 1 minuto" },
            "400": { description: "Datos de solicitud inválidos" },
          },
        },
        get: {
          summary: "Listar expedientes con estado Semáforo LOPA (RBAC OAC)",
          security: [{ BearerAuth: [] }],
          responses: {
            "200": { description: "Listado operativo OAC" },
            "401": { description: "Requiere autenticación institucional" },
          },
        },
      },
      "/api/v1/tramites/{cus}/estatus": {
        get: {
          summary: "Consulta pública en tiempo real con Data Masking estricto",
          parameters: [
            { name: "cus", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Metadatos de trazabilidad anonimizados" },
            "404": { description: "CUS no encontrado" },
          },
        },
      },
      "/api/v1/tramites/{cus}/comprobante": {
        get: {
          summary: "Datos del comprobante certificado y Código QR verificable",
          parameters: [
            { name: "cus", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Comprobante con QR y sello HMAC" } },
        },
      },
      "/api/v1/derivaciones": {
        get: {
          summary: "Bandeja de derivaciones interoperables del Ente Piloto",
          security: [{ BearerAuth: [] }],
          responses: { "200": { description: "Expedientes derivados vía MIO" } },
        },
        post: {
          summary: "Derivar expediente OAC hacia ente descentralizado piloto vía MIO",
          security: [{ BearerAuth: [] }],
          responses: { "200": { description: "Derivación certificada HTTP 200" } },
        },
      },
      "/api/v1/derivaciones/{cus}/acuse": {
        post: {
          summary: "Emitir acuse electrónico firmado bajo estándar SUSCERTE",
          security: [{ BearerAuth: [] }],
          parameters: [
            { name: "cus", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Acuse SUSCERTE emitido" } },
        },
      },
      "/api/v1/datos-abiertos": {
        get: {
          summary: "Portal público de Datos Abiertos (.JSON o ?format=csv)",
          parameters: [
            {
              name: "format",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["json", "csv"] },
            },
          ],
          responses: { "200": { description: "Indicadores agregados sin PII" } },
        },
      },
    },
  };

  return NextResponse.json(spec);
}
