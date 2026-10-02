import type { Attachment, Conflict, FieldSnap, Note, PinRecord } from "./types";

const DB_NAME = "fieldbook";
const DB_VERSION = 2;

type MetaRow =
  | { key: "pin"; salt: string; hash: string }
  | { key: "deviceId"; value: string };

let opening: Promise<IDBDatabase> | null = null;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
  });
}

function openDb(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("notes")) {
        db.createObjectStore("notes", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("attachments")) {
        const store = db.createObjectStore("attachments", { keyPath: "id" });
        store.createIndex("byNote", "noteId", { unique: false });
      }
      if (!db.objectStoreNames.contains("blobs")) {
        db.createObjectStore("blobs", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("conflicts")) {
        const store = db.createObjectStore("conflicts", { keyPath: "id" });
        store.createIndex("byNote", "noteId", { unique: false });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("history")) {
        const store = db.createObjectStore("history", { keyPath: "id" });
        store.createIndex("byNote", "noteId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error ?? new Error("Could not open Fieldbook"));
    };
  });
  return opening;
}

async function readAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  const tx = db.transaction(storeName, "readonly");
  const rows = await request(tx.objectStore(storeName).getAll() as IDBRequest<T[]>);
  await transactionDone(tx);
  return rows;
}

async function putRow(storeName: string, value: unknown): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
}

async function deleteRow(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).delete(key);
  await transactionDone(tx);
}

export const db = {
  notes: () => readAll<Note>("notes"),
  putNote: (note: Note) => putRow("notes", note),
  deleteNote: (id: string) => deleteRow("notes", id),
  attachments: () => readAll<Attachment>("attachments"),
  putAttachment: (row: Attachment) => putRow("attachments", row),
  deleteAttachment: (id: string) => deleteRow("attachments", id),
  conflicts: () => readAll<Conflict>("conflicts"),
  putConflict: (row: Conflict) => putRow("conflicts", row),
  deleteConflict: (id: string) => deleteRow("conflicts", id),
  async putBlob(id: string, blob: Blob): Promise<void> {
    await putRow("blobs", { id, blob });
  },
  async getBlob(id: string): Promise<Blob | null> {
    const db = await openDb();
    const tx = db.transaction("blobs", "readonly");
    const row = await request(
      tx.objectStore("blobs").get(id) as IDBRequest<{ id: string; blob: Blob } | undefined>,
    );
    await transactionDone(tx);
    return row?.blob ?? null;
  },
  deleteBlob: (id: string) => deleteRow("blobs", id),
  async getMeta<K extends MetaRow["key"]>(key: K): Promise<Extract<MetaRow, { key: K }> | null> {
    const db = await openDb();
    const tx = db.transaction("meta", "readonly");
    const row = await request(tx.objectStore("meta").get(key) as IDBRequest<MetaRow | undefined>);
    await transactionDone(tx);
    return (row ?? null) as Extract<MetaRow, { key: K }> | null;
  },
  putMeta: (row: MetaRow) => putRow("meta", row),
  deleteMeta: (key: MetaRow["key"]) => deleteRow("meta", key),
  putHistory: (row: FieldSnap) => putRow("history", row),
  deleteHistory: (id: string) => deleteRow("history", id),
  async historyFor(noteId: string): Promise<FieldSnap[]> {
    const database = await openDb();
    const tx = database.transaction("history", "readonly");
    const rows = await request(
      tx.objectStore("history").index("byNote").getAll(noteId) as IDBRequest<FieldSnap[]>,
    );
    await transactionDone(tx);
    return rows;
  },
  async deleteHistoryFor(noteId: string): Promise<void> {
    const rows = await this.historyFor(noteId);
    await Promise.all(rows.map((row) => deleteRow("history", row.id)));
  },
};

export type { PinRecord };
