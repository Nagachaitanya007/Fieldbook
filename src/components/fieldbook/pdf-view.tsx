import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerSrc;

const PAGE_CAP = 30;

export function PdfView({ blobId }: { blobId: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState("");
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let dead = false;
    const task = { current: null as { destroy: () => Promise<void> } | null };
    void (async () => {
      const { db } = await import("@/fieldbook/db");
      const blob = await db.getBlob(blobId);
      if (!blob || dead) return;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const workers = [
        new URL(workerSrc, window.location.href).href,
        new URL("/pdfjs/pdf.worker.min.mjs", window.location.href).href,
      ];
      let lastError: unknown;
      for (const src of workers) {
        if (dead) return;
        GlobalWorkerOptions.workerSrc = src;
        const loading = getDocument({
          data: bytes.slice(),
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
          wasmUrl: "/pdfjs/wasm/",
        });
        task.current = loading;
        try {
          const opened = await loading.promise;
          if (dead) {
            await opened.destroy();
            return;
          }
          setDoc(opened);
          return;
        } catch (error) {
          lastError = error;
          await loading.destroy().catch(() => {});
        }
      }
      console.error(lastError);
      if (!dead) setError("Could not open this PDF.");
    })().catch((error) => {
      console.error(error);
      if (!dead) setError("Could not open this PDF.");
    });
    return () => {
      dead = true;
      void task.current?.destroy().catch(() => {});
      setDoc(null);
    };
  }, [blobId]);

  if (error) return <p className="text-pretty text-muted">{error} Download it from the note instead.</p>;
  if (!doc) return <p className="text-sm text-muted">Opening the PDF…</p>;

  const shown = Math.min(doc.numPages, PAGE_CAP);
  return (
    <div ref={host} className="space-y-3">
      <p className="text-sm text-muted tabular-nums">
        {doc.numPages === 1 ? "1 page" : `${shown} of ${doc.numPages} pages`}
      </p>
      {Array.from({ length: shown }, (_, index) => (
        <PdfPage key={index + 1} doc={doc} pageNumber={index + 1} />
      ))}
      {doc.numPages > PAGE_CAP ? <p className="text-sm text-muted">The rest of the file is still saved. Download it to read every page.</p> : null}
    </div>
  );
}

function PdfPage({ doc, pageNumber }: { doc: PDFDocumentProxy; pageNumber: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dead = false;
    let render: { cancel: () => void } | null = null;
    void (async () => {
      const page = await doc.getPage(pageNumber);
      if (dead) return;
      const box = canvas.parentElement?.clientWidth || 320;
      const base = page.getViewport({ scale: 1 });
      const scale = (box / base.width) * Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      try {
        const task = page.render({ canvas, viewport });
        render = task;
        await task.promise;
      } catch (error) {
        if (!ctx) throw error;
        const task = page.render({ canvas: null, canvasContext: ctx, viewport });
        render = task;
        await task.promise;
      }
    })().catch(() => {
      if (!dead) setFailed(true);
    });
    return () => {
      dead = true;
      render?.cancel();
    };
  }, [doc, pageNumber]);

  if (failed) return <p className="text-sm text-muted">Page {pageNumber} could not be drawn.</p>;
  return (
    <div className="overflow-hidden rounded-md border border-line bg-card">
      <canvas ref={canvasRef} className="block h-auto w-full" />
    </div>
  );
}
