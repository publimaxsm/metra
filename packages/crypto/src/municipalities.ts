export interface FalconMunicipality {
  ine: string;
  nombre: string;
  capital: string;
}

/**
 * Los 25 municipios oficiales del Estado Falcón con código estadístico INE.
 */
export const FALCON_MUNICIPALITIES: readonly FalconMunicipality[] = [
  { ine: "1101", nombre: "Acosta", capital: "San Juan de los Cayos" },
  { ine: "1102", nombre: "Bolívar", capital: "San Luis" },
  { ine: "1103", nombre: "Buchivacoa", capital: "Capatárida" },
  { ine: "1104", nombre: "Cacique Manaure", capital: "Yaracal" },
  { ine: "1105", nombre: "Carirubana", capital: "Punto Fijo" },
  { ine: "1106", nombre: "Colina", capital: "La Vela de Coro" },
  { ine: "1107", nombre: "Dabajuro", capital: "Dabajuro" },
  { ine: "1108", nombre: "Democracia", capital: "Pedregal" },
  { ine: "1109", nombre: "Falcón", capital: "Pueblo Nuevo" },
  { ine: "1110", nombre: "Federación", capital: "Churuguara" },
  { ine: "1111", nombre: "Jacura", capital: "Jacura" },
  { ine: "1112", nombre: "José Laurencio Silva", capital: "Tucacas" },
  { ine: "1113", nombre: "Los Taques", capital: "Santa Cruz de Los Taques" },
  { ine: "1114", nombre: "Mauroa", capital: "Mene de Mauroa" },
  { ine: "1115", nombre: "Miranda", capital: "Santa Ana de Coro" },
  { ine: "1116", nombre: "Monseñor Iturriza", capital: "Chichiriviche" },
  { ine: "1117", nombre: "Palmasola", capital: "Palmasola" },
  { ine: "1118", nombre: "Petit", capital: "Cabure" },
  { ine: "1119", nombre: "Píritu", capital: "Píritu" },
  { ine: "1120", nombre: "San Francisco", capital: "Mirimire" },
  { ine: "1121", nombre: "Sucre", capital: "La Cruz de Taratara" },
  { ine: "1122", nombre: "Tocópero", capital: "Tocópero" },
  { ine: "1123", nombre: "Unión", capital: "Santa Cruz de Bucaral" },
  { ine: "1124", nombre: "Urumaco", capital: "Urumaco" },
  { ine: "1125", nombre: "Zamora", capital: "Puerto Cumarebo" },
] as const;

export const PQRS_TYPES = [
  "Petición",
  "Queja",
  "Reclamo",
  "Solicitud",
  "Sugerencia",
  "Trámite",
] as const;

export type PqrsType = (typeof PQRS_TYPES)[number];

export const TRAMITE_MATERIAS = [
  "Salud",
  "Ayuda Social",
  "Servicios Públicos",
  "Infraestructura",
  "Educación",
  "Orientación DJP",
] as const;

export type TramiteMateria = (typeof TRAMITE_MATERIAS)[number];

export type TramiteFase =
  | "recibido_oac"
  | "validacion"
  | "derivado_api"
  | "en_evaluacion"
  | "respuesta_emitida";

export const FASE_LABELS: Record<TramiteFase, string> = {
  recibido_oac: "Recibido en OAC Coro",
  validacion: "Validación inicial OAC",
  derivado_api: "Derivado vía API MIO",
  en_evaluacion: "En evaluación técnica",
  respuesta_emitida: "Respuesta oficial emitida",
};

export function findMunicipalityByName(name: string): FalconMunicipality | undefined {
  const normalized = name.trim().toLowerCase();
  return FALCON_MUNICIPALITIES.find(
    (m) => m.nombre.toLowerCase() === normalized || m.ine === normalized
  );
}
