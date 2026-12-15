import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export type UserRole =
  | "analista_oac"
  | "director_oac"
  | "enlace_ente_piloto"
  | "vocero_comunal"
  | "admin_ti";

export interface RecaudoMetadata {
  nombre: string;
  tamanoKb: number;
  tipoMime: string;
  hashSha256: string;
}

export const users = pgTable("users", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  email: text("email").notNull().unique(),
  nombre: text("nombre").notNull(),
  passwordHash: text("password_hash").notNull(),
  rol: text("rol").$type<UserRole>().notNull(),
  dependencia: text("dependencia").notNull(),
  activo: boolean("activo").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const entities = pgTable("entities", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
  esPiloto: boolean("es_piloto").notNull().default(false),
  endpointMio: text("endpoint_mio").notNull(),
  slaHoras: integer("sla_horas").notNull().default(24),
  activo: boolean("activo").notNull().default(true),
});

export const tramites = pgTable(
  "tramites",
  {
    id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
    cus: text("cus").notNull().unique(),
    tipoPqrs: text("tipo_pqrs").notNull(),
    materia: text("materia").notNull(),
    municipio: text("municipio").notNull(),
    municipioIne: text("municipio_ine").notNull(),
    asunto: text("asunto").notNull(),
    descripcion: text("descripcion").notNull(),
    solicitanteNombre: text("solicitante_nombre").notNull(),
    solicitanteCedula: text("solicitante_cedula").notNull(),
    solicitanteContacto: text("solicitante_contacto").notNull(),
    hashSolicitante: text("hash_solicitante").notNull(),
    dependenciaActual: text("dependencia_actual").notNull().default("OAC Coro"),
    fase: text("fase").notNull().default("recibido_oac"),
    lopaDiasPlazo: integer("lopa_dias_plazo").notNull().default(15),
    escaladoDireccion: boolean("escalado_direccion").notNull().default(false),
    hmacSeal: text("hmac_seal").notNull(),
    nonce: text("nonce").notNull(),
    timestampUtc: integer("timestamp_utc").notNull(),
    qrToken: text("qr_token").notNull(),
    canalOrigen: text("canal_origen").notNull().default("pwa_ciudadano"),
    recaudosJson: jsonb("recaudos_json").$type<RecaudoMetadata[]>().notNull().default([]),
    observacionPublica: text("observacion_publica").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_tramites_fase").on(table.fase),
    index("idx_tramites_municipio").on(table.municipio),
    index("idx_tramites_created").on(table.createdAt),
  ]
);

/**
 * Bitácora inmutable (append-only) de trazabilidad jurídica.
 */
export const tramiteEventos = pgTable(
  "tramite_eventos",
  {
    id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
    tramiteId: integer("tramite_id")
      .notNull()
      .references(() => tramites.id, { onDelete: "cascade" }),
    cus: text("cus").notNull(),
    fase: text("fase").notNull(),
    titulo: text("titulo").notNull(),
    detallePublico: text("detalle_publico").notNull(),
    actorRol: text("actor_rol").notNull(),
    actorNombre: text("actor_nombre").notNull(),
    hashEvento: text("hash_evento").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_eventos_cus").on(table.cus)]
);

export const derivacionesMio = pgTable(
  "derivaciones_mio",
  {
    id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
    tramiteId: integer("tramite_id")
      .notNull()
      .references(() => tramites.id, { onDelete: "cascade" }),
    cus: text("cus").notNull(),
    origenCodigo: text("origen_codigo").notNull(),
    destinoCodigo: text("destino_codigo").notNull(),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    httpStatus: integer("http_status").notNull().default(200),
    latenciaMs: integer("latencia_ms").notNull().default(120),
    acuseSuscerteHash: text("acuse_suscerte_hash"),
    acuseCertificadoId: text("acuse_certificado_id"),
    acuseEmitidoAt: timestamp("acuse_emitido_at", { withTimezone: true }),
    acuseObservacion: text("acuse_observacion"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_derivaciones_cus").on(table.cus)]
);
