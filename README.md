# METRA — Ventanilla Digital Interoperable (Estado Falcón · UCAB-CAF)

**METRA (Modelo Eficiente de Trazabilidad y Respuesta Automatizada)** es un ecosistema GovTech 100% software libre diseñado para erradicar la opacidad administrativa en la Oficina de Atención al Ciudadano (OAC) de la Gobernación del Estado Falcón.

## Arquitectura del Monorepo

- `packages/crypto` (`@metra/crypto`): Catálogo oficial de los **25 municipios del Estado Falcón**, tipos **PQRS+T**, protocolo criptográfico **CUS** (`HMAC-SHA256`), firma **JWS** para QR antifalsificación, firma **SUSCERTE** simulada y **Motor Legal LOPA** de días hábiles.
- `packages/db` (`@metra/db`): Esquema relacional **PostgreSQL + Drizzle ORM** (`users`, `entities`, `tramites`, `tramite_eventos` append-only, `derivaciones_mio`) con soporte dual: PostgreSQL externo (`DATABASE_URL`) o PostgreSQL embebido local (`PGlite` persistido en `.metra-pgdata/`) sin configuración adicional.
- `apps/web` (`@metra/web`): **Next.js App Router + Tailwind CSS v4 + PWA Offline-First** con cola **IndexedDB** para municipios con baja conectividad, **Data Masking** en consultas públicas, **Dashboard OAC + Semáforo LOPA**, **Bandeja del Ente Piloto**, **Portal de Datos Abiertos** (`.CSV`/`.JSON`) y **API RESTful OpenAPI 3.1** bajo norma **MIO-CNTI**.

## Arranque rápido local

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. En el primer arranque la base PostgreSQL local se inicializa automáticamente con los 25 municipios, 5 usuarios institucionales y 8 expedientes realistas (incluyendo `FAL-2026-894A2C`).

## Despliegue en producción (Servidor Coro / VPS con Docker)

```bash
docker compose up --build -d
```

## Accesos institucionales de prueba (`/acceso`)

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| Analista OAC Coro | `analista@oac.falcon.gob.ve` | `Metra2026!` |
| Dirección General OAC | `director@oac.falcon.gob.ve` | `Metra2026!` |
| Ente Piloto (Secretaría de Salud) | `salud@entepiloto.falcon.gob.ve` | `Metra2026!` |
| Vocero Comunal | `vocero@comunidad.falcon.gob.ve` | `Metra2026!` |

> Los ciudadanos **no requieren cuenta ni contraseña** para radicar solicitudes (`/`) ni consultar su expediente (`/seguimiento`).
