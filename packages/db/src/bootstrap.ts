import { count } from "drizzle-orm";
import { findMunicipalityByName } from "@metra/crypto";
import {
  computeCusSeal,
  computeEventHash,
  hashSolicitante,
  signQrToken,
  signSuscerteReceipt,
} from "@metra/crypto/server";
import { execRawSql, getDb } from "./client";
import { hashPassword } from "./password";
import {
  derivacionesMio,
  entities,
  tramiteEventos,
  tramites,
  users,
} from "./schema";

type GlobalReady = { __metraReadyPromise?: Promise<void> };
const g = globalThis as unknown as GlobalReady;

const DDL_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL,
  dependencia TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entities (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  es_piloto BOOLEAN NOT NULL DEFAULT FALSE,
  endpoint_mio TEXT NOT NULL,
  sla_horas INTEGER NOT NULL DEFAULT 24,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS tramites (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cus TEXT NOT NULL UNIQUE,
  tipo_pqrs TEXT NOT NULL,
  materia TEXT NOT NULL,
  municipio TEXT NOT NULL,
  municipio_ine TEXT NOT NULL,
  asunto TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  solicitante_nombre TEXT NOT NULL,
  solicitante_cedula TEXT NOT NULL,
  solicitante_contacto TEXT NOT NULL,
  hash_solicitante TEXT NOT NULL,
  dependencia_actual TEXT NOT NULL DEFAULT 'OAC Coro',
  fase TEXT NOT NULL DEFAULT 'recibido_oac',
  lopa_dias_plazo INTEGER NOT NULL DEFAULT 15,
  escalado_direccion BOOLEAN NOT NULL DEFAULT FALSE,
  hmac_seal TEXT NOT NULL,
  nonce TEXT NOT NULL,
  timestamp_utc INTEGER NOT NULL,
  qr_token TEXT NOT NULL,
  canal_origen TEXT NOT NULL DEFAULT 'pwa_ciudadano',
  recaudos_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  observacion_publica TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramites_fase ON tramites(fase);
CREATE INDEX IF NOT EXISTS idx_tramites_municipio ON tramites(municipio);
CREATE INDEX IF NOT EXISTS idx_tramites_created ON tramites(created_at);

CREATE TABLE IF NOT EXISTS tramite_eventos (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tramite_id INTEGER NOT NULL REFERENCES tramites(id) ON DELETE CASCADE,
  cus TEXT NOT NULL,
  fase TEXT NOT NULL,
  titulo TEXT NOT NULL,
  detalle_publico TEXT NOT NULL,
  actor_rol TEXT NOT NULL,
  actor_nombre TEXT NOT NULL,
  hash_evento TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eventos_cus ON tramite_eventos(cus);

CREATE TABLE IF NOT EXISTS derivaciones_mio (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tramite_id INTEGER NOT NULL REFERENCES tramites(id) ON DELETE CASCADE,
  cus TEXT NOT NULL,
  origen_codigo TEXT NOT NULL,
  destino_codigo TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  http_status INTEGER NOT NULL DEFAULT 200,
  latencia_ms INTEGER NOT NULL DEFAULT 120,
  acuse_suscerte_hash TEXT,
  acuse_certificado_id TEXT,
  acuse_emitido_at TIMESTAMPTZ,
  acuse_observacion TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_derivaciones_cus ON derivaciones_mio(cus);
`;

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function seedInitialData(): Promise<void> {
  const db = getDb();

  const [{ value: userCount }] = await db.select({ value: count() }).from(users);
  if (userCount === 0) {
    await db.insert(users).values([
      {
        email: "analista@oac.falcon.gob.ve",
        nombre: "Cleyret Márquez",
        passwordHash: hashPassword("Metra2026!"),
        rol: "analista_oac",
        dependencia: "OAC Coro · Taquilla y Mesa Técnica",
      },
      {
        email: "director@oac.falcon.gob.ve",
        nombre: "Dirección General OAC",
        passwordHash: hashPassword("Metra2026!"),
        rol: "director_oac",
        dependencia: "Despacho OAC · Gobernación de Falcón",
      },
      {
        email: "salud@entepiloto.falcon.gob.ve",
        nombre: "Enlace Secretaría de Salud",
        passwordHash: hashPassword("Metra2026!"),
        rol: "enlace_ente_piloto",
        dependencia: "Secretaría Regional de Salud (Ente Piloto)",
      },
      {
        email: "vocero@comunidad.falcon.gob.ve",
        nombre: "Rosaura Chirinos",
        passwordHash: hashPassword("Metra2026!"),
        rol: "vocero_comunal",
        dependencia: "Consejo Comunal Mauroa · Veeduría Digital",
      },
      {
        email: "ti@falcon.gob.ve",
        nombre: "Auditoría Informática CNTI",
        passwordHash: hashPassword("Metra2026!"),
        rol: "admin_ti",
        dependencia: "Dirección de Informática · Coro",
      },
    ]);
  }

  const [{ value: entityCount }] = await db.select({ value: count() }).from(entities);
  if (entityCount === 0) {
    await db.insert(entities).values([
      {
        codigo: "OAC-CORO",
        nombre: "Oficina de Atención al Ciudadano (Coro)",
        esPiloto: false,
        endpointMio: "/api/v1/tramites",
        slaHoras: 24,
      },
      {
        codigo: "ENTE-SALUD-FAL",
        nombre: "Secretaría Regional de Salud (Ente Piloto)",
        esPiloto: true,
        endpointMio: "/api/v1/derivaciones",
        slaHoras: 24,
      },
    ]);
  }

  const [{ value: tramiteCount }] = await db.select({ value: count() }).from(tramites);
  if (tramiteCount > 0) return;

  const seedCases = [
    {
      cus: "FAL-2026-894A2C",
      tipoPqrs: "Solicitud",
      materia: "Salud",
      municipio: "Mauroa",
      asunto: "Apoyo con insumo médico ambulatorio",
      descripcion:
        "Solicitud de dotación de kit de curas e insulina ambulatoria para paciente crónico en Mene de Mauroa.",
      solicitanteNombre: "María Alejandra Vargas",
      solicitanteCedula: "V-16482910",
      solicitanteContacto: "+58 412-6801122",
      dependenciaActual: "Secretaría de Salud (Ente piloto)",
      fase: "en_evaluacion",
      createdAt: daysAgo(4),
      escaladoDireccion: false,
      canalOrigen: "pwa_ciudadano",
      recaudosJson: [
        {
          nombre: "informe_medico_mauroa.pdf",
          tamanoKb: 420,
          tipoMime: "application/pdf",
          hashSha256: "8f4b21c90e7a5d1134ab",
        },
      ],
      observacionPublica:
        "Expediente validado por Dirección de Salud. Entrega programada en ambulatorio de Mauroa.",
      derived: true,
      acuseEmitido: false,
    },
    {
      cus: "FAL-2026-7C31D0",
      tipoPqrs: "Petición",
      materia: "Ayuda Social",
      municipio: "Carirubana",
      asunto: "Silla de ruedas para adulto mayor en Punto Fijo",
      descripcion:
        "Petición de ayuda técnica ortopédica avalada por consejo comunal de Caja de Agua.",
      solicitanteNombre: "José Gregorio Colina",
      solicitanteCedula: "V-9521403",
      solicitanteContacto: "+58 414-6903344",
      dependenciaActual: "OAC Coro",
      fase: "recibido_oac",
      createdAt: daysAgo(1),
      escaladoDireccion: false,
      canalOrigen: "pwa_ciudadano",
      recaudosJson: [
        {
          nombre: "constancia_medica_punto_fijo.pdf",
          tamanoKb: 318,
          tipoMime: "application/pdf",
          hashSha256: "2a7c19e410b98d12aa01",
        },
      ],
      observacionPublica: "Solicitud recibida en cola de validación OAC Coro.",
      derived: false,
      acuseEmitido: false,
    },
    {
      cus: "FAL-2026-51B9E2",
      tipoPqrs: "Reclamo",
      materia: "Salud",
      municipio: "José Laurencio Silva",
      asunto: "Dotación prioritaria para ambulatorio de Tucacas",
      descripcion:
        "Reclamo comunitario por demora en reposición de suero antiofídico y antibióticos básicos.",
      solicitanteNombre: "Yelitza Peña",
      solicitanteCedula: "V-18334092",
      solicitanteContacto: "+58 424-6120987",
      dependenciaActual: "OAC Coro",
      fase: "validacion",
      createdAt: daysAgo(19),
      escaladoDireccion: false,
      canalOrigen: "vocero_comunal",
      recaudosJson: [
        {
          nombre: "acta_comunal_tucacas.pdf",
          tamanoKb: 512,
          tipoMime: "application/pdf",
          hashSha256: "6d8e1102a77f90bc1209",
        },
      ],
      observacionPublica: "Alerta preventiva LOPA: pendiente de despacho urgente por API MIO.",
      derived: false,
      acuseEmitido: false,
    },
    {
      cus: "FAL-2026-0AF47B",
      tipoPqrs: "Trámite",
      materia: "Salud",
      municipio: "Zamora",
      asunto: "Jornadas de vacunación rural en Cumarebo",
      descripcion:
        "Coordinación de operativo sanitario itinerante para caseríos rurales de la parroquia La Ciénaga.",
      solicitanteNombre: "Luis Beltrán Navarro",
      solicitanteCedula: "V-12889431",
      solicitanteContacto: "+58 416-5508877",
      dependenciaActual: "Secretaría de Salud (Ente piloto)",
      fase: "derivado_api",
      createdAt: daysAgo(7),
      escaladoDireccion: false,
      canalOrigen: "pwa_ciudadano",
      recaudosJson: [
        {
          nombre: "censo_comunitario_zamora.pdf",
          tamanoKb: 640,
          tipoMime: "application/pdf",
          hashSha256: "3f9a8810c21b00ee9910",
        },
      ],
      observacionPublica: "Derivado vía puente API MIO hacia Secretaría de Salud.",
      derived: true,
      acuseEmitido: false,
    },
    {
      cus: "FAL-2026-D2E815",
      tipoPqrs: "Queja",
      materia: "Servicios Públicos",
      municipio: "Miranda",
      asunto: "Revisión de acometida de agua potable sector Pantano",
      descripcion:
        "Queja por fuga persistente sin atención tras oficio físico previo en taquilla.",
      solicitanteNombre: "Carmen Elena Lugo",
      solicitanteCedula: "V-11409281",
      solicitanteContacto: "+58 412-7704411",
      dependenciaActual: "OAC Coro",
      fase: "validacion",
      createdAt: daysAgo(25),
      escaladoDireccion: true,
      canalOrigen: "taquilla_oac",
      recaudosJson: [],
      observacionPublica:
        "Caso vencido en plazo LOPA: escalado automáticamente a Dirección General OAC.",
      derived: false,
      acuseEmitido: false,
    },
    {
      cus: "FAL-2026-3B6C9A",
      tipoPqrs: "Solicitud",
      materia: "Salud",
      municipio: "Falcón",
      asunto: "Estudio diagnóstico especializado en Pueblo Nuevo",
      descripcion:
        "Solicitud de orden médica y cobertura regional para tomografía contrastada.",
      solicitanteNombre: "Ramón Antonio Primera",
      solicitanteCedula: "V-7512039",
      solicitanteContacto: "+58 414-6201938",
      dependenciaActual: "Secretaría de Salud (Ente piloto)",
      fase: "respuesta_emitida",
      createdAt: daysAgo(9),
      escaladoDireccion: false,
      canalOrigen: "taquilla_oac",
      recaudosJson: [
        {
          nombre: "orden_especialista.pdf",
          tamanoKb: 280,
          tipoMime: "application/pdf",
          hashSha256: "9a1c3322fe10aa018822",
        },
      ],
      observacionPublica:
        "Orden médica aprobada. Retirar referencia electrónica en Hospital Universitario de Coro o mediante este comprobante CUS.",
      derived: true,
      acuseEmitido: true,
    },
    {
      cus: "FAL-2026-6E12C4",
      tipoPqrs: "Reclamo",
      materia: "Salud",
      municipio: "Colina",
      asunto: "Reposición de reactivos de laboratorio en La Vela",
      descripcion: "Solicitud de reactivos hematológicos para red ambulatoria municipal.",
      solicitanteNombre: "Nuris González",
      solicitanteCedula: "V-15223910",
      solicitanteContacto: "+58 412-5581200",
      dependenciaActual: "Secretaría de Salud (Ente piloto)",
      fase: "derivado_api",
      createdAt: daysAgo(18),
      escaladoDireccion: false,
      canalOrigen: "offline_sync",
      recaudosJson: [
        {
          nombre: "inventario_ambulatorio_vela.pdf",
          tamanoKb: 390,
          tipoMime: "application/pdf",
          hashSha256: "5b12aa009911ee227733",
        },
      ],
      observacionPublica: "En bandeja de Secretaría de Salud con alerta preventiva de SLA.",
      derived: true,
      acuseEmitido: false,
    },
    {
      cus: "FAL-2026-9A41F3",
      tipoPqrs: "Trámite",
      materia: "Orientación DJP",
      municipio: "Dabajuro",
      asunto: "Asesoría interactiva para Declaración Jurada de Patrimonio",
      descripcion: "Orientación para funcionario local en actualización anual de DJP.",
      solicitanteNombre: "Eduardo José Morales",
      solicitanteCedula: "V-14908123",
      solicitanteContacto: "+58 424-6019940",
      dependenciaActual: "OAC Coro",
      fase: "recibido_oac",
      createdAt: daysAgo(2),
      escaladoDireccion: false,
      canalOrigen: "pwa_ciudadano",
      recaudosJson: [],
      observacionPublica: "Radicado mediante ventanilla digital; pendiente de revisión OAC.",
      derived: false,
      acuseEmitido: false,
    },
  ];

  for (const item of seedCases) {
    const muni = findMunicipalityByName(item.municipio) ?? {
      ine: "1115",
      nombre: item.municipio,
      capital: "Coro",
    };
    const timestampUtc = Math.floor(item.createdAt.getTime() / 1000);
    const nonce = `seed_${item.cus.slice(-6).toLowerCase()}`;
    const solHash = hashSolicitante(item.solicitanteCedula);
    const hmacSeal = computeCusSeal({
      idTramite: item.cus,
      hashSolicitante: solHash,
      codigoDependencia: "OAC-CORO",
      timestampUtc,
      nonce,
    });
    const qrToken = await signQrToken({
      cus: item.cus,
      hmacPrefix: hmacSeal.slice(0, 16),
      ts: timestampUtc,
    });

    const [inserted] = await db
      .insert(tramites)
      .values({
        cus: item.cus,
        tipoPqrs: item.tipoPqrs,
        materia: item.materia,
        municipio: muni.nombre,
        municipioIne: muni.ine,
        asunto: item.asunto,
        descripcion: item.descripcion,
        solicitanteNombre: item.solicitanteNombre,
        solicitanteCedula: item.solicitanteCedula,
        solicitanteContacto: item.solicitanteContacto,
        hashSolicitante: solHash,
        dependenciaActual: item.dependenciaActual,
        fase: item.fase,
        lopaDiasPlazo: 15,
        escaladoDireccion: item.escaladoDireccion,
        hmacSeal,
        nonce,
        timestampUtc,
        qrToken,
        canalOrigen: item.canalOrigen,
        recaudosJson: item.recaudosJson,
        observacionPublica: item.observacionPublica,
        createdAt: item.createdAt,
        updatedAt: item.createdAt,
      })
      .returning({ id: tramites.id });

    const baseDate = item.createdAt;
    await db.insert(tramiteEventos).values({
      tramiteId: inserted.id,
      cus: item.cus,
      fase: "recibido_oac",
      titulo: "1. Recibido en OAC Coro",
      detallePublico: `Comprobante CUS ${item.cus} emitido con sello HMAC-SHA256 en menos de 1 minuto.`,
      actorRol: item.canalOrigen,
      actorNombre: "Ventanilla Digital METRA",
      hashEvento: computeEventHash([item.cus, "recibido_oac", String(timestampUtc)]),
      createdAt: baseDate,
    });

    if (item.derived) {
      const derivDate = new Date(baseDate.getTime() + 6 * 60 * 60 * 1000);
      const payload = {
        cus: item.cus,
        municipio_ine: muni.ine,
        categoria: `${item.tipoPqrs.toUpperCase()}_${item.materia.toUpperCase().replace(/\s+/g, "_")}`,
        lopa_dias_plazo: 15,
        hmac_sha256: hmacSeal.slice(0, 20),
        origen: "OAC-CORO",
        destino: "ENTE-SALUD-FAL",
      };

      const receipt = item.acuseEmitido
        ? signSuscerteReceipt({
            cus: item.cus,
            origen: "OAC-CORO",
            destino: "ENTE-SALUD-FAL",
            observacion: item.observacionPublica,
            emitidoAt: new Date(derivDate.getTime() + 5 * 60 * 60 * 1000),
          })
        : null;

      await db.insert(derivacionesMio).values({
        tramiteId: inserted.id,
        cus: item.cus,
        origenCodigo: "OAC-CORO",
        destinoCodigo: "ENTE-SALUD-FAL",
        payloadJson: payload,
        httpStatus: 200,
        latenciaMs: 142,
        acuseSuscerteHash: receipt?.acuseHash ?? null,
        acuseCertificadoId: receipt?.certificadoId ?? null,
        acuseEmitidoAt: receipt ? new Date(receipt.emitidoUtc) : null,
        acuseObservacion: item.acuseEmitido ? item.observacionPublica : null,
        createdAt: derivDate,
      });

      await db.insert(tramiteEventos).values({
        tramiteId: inserted.id,
        cus: item.cus,
        fase: "derivado_api",
        titulo: "2. Derivado vía API MIO",
        detallePublico:
          "Expediente transferido electrónicamente a Secretaría Regional de Salud bajo estándar MIO-CNTI.",
        actorRol: "analista_oac",
        actorNombre: "Cleyret Márquez",
        hashEvento: computeEventHash([item.cus, "derivado_api", derivDate.toISOString()]),
        createdAt: derivDate,
      });

      if (item.fase === "en_evaluacion" || item.fase === "respuesta_emitida") {
        const evalDate = new Date(derivDate.getTime() + 4 * 60 * 60 * 1000);
        await db.insert(tramiteEventos).values({
          tramiteId: inserted.id,
          cus: item.cus,
          fase: "en_evaluacion",
          titulo: "3. En evaluación técnica",
          detallePublico:
            "Secretaría de Salud (Ente piloto) revisa recaudos médicos y programación territorial.",
          actorRol: "enlace_ente_piloto",
          actorNombre: "Enlace Secretaría de Salud",
          hashEvento: computeEventHash([item.cus, "en_evaluacion", evalDate.toISOString()]),
          createdAt: evalDate,
        });
      }

      if (item.fase === "respuesta_emitida" && receipt) {
        const respDate = new Date(derivDate.getTime() + 5 * 60 * 60 * 1000);
        await db.insert(tramiteEventos).values({
          tramiteId: inserted.id,
          cus: item.cus,
          fase: "respuesta_emitida",
          titulo: "4. Respuesta oficial emitida",
          detallePublico: `${item.observacionPublica} (${receipt.certificadoId})`,
          actorRol: "enlace_ente_piloto",
          actorNombre: "Enlace Secretaría de Salud",
          hashEvento: receipt.acuseHash,
          createdAt: respDate,
        });
      }
    }
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!g.__metraReadyPromise) {
    g.__metraReadyPromise = (async () => {
      await execRawSql(DDL_SQL);
      await seedInitialData();
    })().catch((err) => {
      g.__metraReadyPromise = undefined;
      throw err;
    });
  }
  return g.__metraReadyPromise;
}
