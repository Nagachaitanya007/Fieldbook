import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { db } from "./db";
import { mediaPath, noteFileName, noteToText } from "./format";
import type { Attachment, Note } from "./types";

export type ZipManifest = {
  app: "fieldbook";
  version: 1;
  exportedAt: number;
  notes: Note[];
  attachments: Attachment[];
  media: Record<string, string>;
};

function toBlobPart(bytes: Uint8Array, type: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type });
}

export async function exportZip(notes: Note[], attachments: Attachment[]): Promise<Blob> {
  const files: Record<string, Uint8Array> = {};
  const media: Record<string, string> = {};
  for (const note of notes) {
    files[noteFileName(note)] = strToU8(noteToText(note, attachments));
  }
  for (const att of attachments) {
    if (!att.blobId) continue;
    const blob = await db.getBlob(att.blobId);
    if (!blob) continue;
    const path = mediaPath(att);
    media[att.id] = path;
    files[path] = new Uint8Array(await blob.arrayBuffer());
  }
  const manifest: ZipManifest = {
    app: "fieldbook",
    version: 1,
    exportedAt: Date.now(),
    notes,
    attachments,
    media,
  };
  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  const zipped = zipSync(files, { level: 6 });
  return toBlobPart(zipped, "application/zip");
}

export async function readZip(file: Blob): Promise<{ manifest: ZipManifest; files: Record<string, Uint8Array> }> {
  const packed = new Uint8Array(await file.arrayBuffer());
  const files = unzipSync(packed);
  const raw = files["manifest.json"];
  if (!raw) throw new Error("This zip has no Fieldbook manifest.");
  const manifest = JSON.parse(strFromU8(raw)) as ZipManifest;
  if (manifest.app !== "fieldbook" || !Array.isArray(manifest.notes)) {
    throw new Error("This zip is not a Fieldbook export.");
  }
  return { manifest, files };
}

export function blobFromZip(bytes: Uint8Array, mime: string): Blob {
  return toBlobPart(bytes, mime || "application/octet-stream");
}
