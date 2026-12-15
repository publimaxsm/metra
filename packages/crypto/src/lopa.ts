export type LopaStatus = "verde" | "amarillo" | "rojo";

export interface LopaEvaluation {
  status: LopaStatus;
  label: string;
  diasPlazo: number;
  diasTranscurridos: number;
  diasRestantes: number;
  porcentaje: number;
  fechaLimiteIso: string;
  debeEscalar: boolean;
}

/**
 * Feriados nacionales fijos en Venezuela (MM-DD) excluidos del cómputo de días hábiles LOPA.
 */
const VENEZUELA_FIXED_HOLIDAYS = new Set([
  "01-01", // Año Nuevo
  "04-19", // Declaración de la Independencia
  "05-01", // Día del Trabajador
  "06-24", // Batalla de Carabobo
  "07-05", // Día de la Independencia
  "07-24", // Natalicio del Libertador
  "10-12", // Resistencia Indígena
  "12-24", // Nochebuena
  "12-25", // Navidad
  "12-31", // Fin de Año
]);

function isBusinessDay(date: Date): boolean {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return !VENEZUELA_FIXED_HOLIDAYS.has(`${mm}-${dd}`);
}

export function addBusinessDays(start: Date, businessDays: number): Date {
  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())
  );
  let remaining = businessDays;
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isBusinessDay(cursor)) {
      remaining -= 1;
    }
  }
  return cursor;
}

export function countBusinessDaysBetween(start: Date, end: Date): number {
  const startDay = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())
  );
  const endDay = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate())
  );
  if (endDay <= startDay) return 0;

  let count = 0;
  const cursor = new Date(startDay);
  while (cursor < endDay) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isBusinessDay(cursor)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Motor de Semaforización Legal LOPA:
 * - Verde: > 2 días hábiles restantes (en plazo legal).
 * - Amarillo: <= 2 días hábiles restantes (<= 48 h hábiles, alerta preventiva).
 * - Rojo: <= 0 días hábiles restantes (vencido, escalamiento automático a Dirección General).
 */
export function computeLopaStatus(
  createdAt: Date,
  diasPlazo = 15,
  now = new Date(),
  cerrado = false
): LopaEvaluation {
  const diasTranscurridos = countBusinessDaysBetween(createdAt, now);
  const diasRestantes = diasPlazo - diasTranscurridos;
  const fechaLimite = addBusinessDays(createdAt, diasPlazo);
  const porcentaje = Math.min(100, Math.max(8, Math.round((diasTranscurridos / Math.max(1, diasPlazo)) * 100)));

  if (cerrado) {
    return {
      status: "verde",
      label: "Cerrado en plazo",
      diasPlazo,
      diasTranscurridos,
      diasRestantes: Math.max(0, diasRestantes),
      porcentaje: 100,
      fechaLimiteIso: fechaLimite.toISOString(),
      debeEscalar: false,
    };
  }

  if (diasRestantes <= 0) {
    return {
      status: "rojo",
      label: "Vencido · Escalado",
      diasPlazo,
      diasTranscurridos,
      diasRestantes,
      porcentaje: 100,
      fechaLimiteIso: fechaLimite.toISOString(),
      debeEscalar: true,
    };
  }

  if (diasRestantes <= 2) {
    return {
      status: "amarillo",
      label: `Alerta · ${diasRestantes * 24} h`,
      diasPlazo,
      diasTranscurridos,
      diasRestantes,
      porcentaje,
      fechaLimiteIso: fechaLimite.toISOString(),
      debeEscalar: false,
    };
  }

  return {
    status: "verde",
    label: `En plazo · ${diasRestantes} d`,
    diasPlazo,
    diasTranscurridos,
    diasRestantes,
    porcentaje,
    fechaLimiteIso: fechaLimite.toISOString(),
    debeEscalar: false,
  };
}
