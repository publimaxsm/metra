export interface OfflinePendingTramite {
  localId: string;
  createdAtIso: string;
  payload: {
    tipoPqrs: string;
    materia: string;
    municipio: string;
    asunto: string;
    descripcion: string;
    solicitanteNombre: string;
    solicitanteCedula: string;
    solicitanteContacto: string;
    canalOrigen: "offline_sync";
    recaudos: Array<{
      nombre: string;
      tamanoKb: number;
      tipoMime: string;
      hashSha256: string;
    }>;
  };
}

const DB_NAME = "metra-offline-db";
const STORE_NAME = "pending_tramites";
const DB_VERSION = 1;

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "localId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineTramite(
  item: OfflinePendingTramite
): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function listOfflineTramites(): Promise<OfflinePendingTramite[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await openOfflineDb();
  const items = await new Promise<OfflinePendingTramite[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as OfflinePendingTramite[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return items.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
}

export async function removeOfflineTramite(localId: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(localId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function flushOfflineQueue(): Promise<string[]> {
  const pending = await listOfflineTramites();
  const syncedCus: string[] = [];

  for (const entry of pending) {
    try {
      const res = await fetch("/api/v1/tramites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry.payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { cus?: string };
        if (data.cus) syncedCus.push(data.cus);
        await removeOfflineTramite(entry.localId);
      }
    } catch {
      // Stop on network failure; retry next reconnect
      break;
    }
  }

  return syncedCus;
}
