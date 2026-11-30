"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, LoaderCircle, RotateCw, Trash2, Upload } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import ToolShell from "@/components/ToolShell";
import ToolHowToFaq from "@/components/ToolHowToFaq";
import { compressPdfGuide } from "@/lib/tool-guides";

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const PRESETS = {
  less: { label: "Less Compress", dpi: 150, quality: 0.84, detail: "Higher image quality · Larger file" },
  recommended: { label: "Recommended Compress", dpi: 110, quality: 0.68, detail: "Balanced quality and size" },
  extreme: { label: "Extreme Compress", dpi: 72, quality: 0.48, detail: "Smallest file · Lower image quality" },
} as const;
type PresetKey = keyof typeof PRESETS;
type Preview = { page: number; image: string };

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
function safePdfName(value: string) {
  const name = value.trim().replace(/\.pdf$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/[. ]+$/g, "").trim();
  return `${name || "compressed-document"}.pdf`;
}
function canvasBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Page image could not be created.")), "image/jpeg", quality));
}

export default function CompressPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState<PresetKey>("recommended");
  const [fileName, setFileName] = useState("");
  const [rotations, setRotations] = useState<number[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isOpeningFile, setIsOpeningFile] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);
  const [documentProxy, setDocumentProxy] = useState<PDFDocumentProxy | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const loadingTaskRef = useRef<{ destroy: () => Promise<void> } | null>(null);
  const loadSequenceRef = useRef(0);

  const pageCount = documentProxy?.numPages ?? 0;
  const anyBusy = isOpeningFile || isCompressing;
  const totalSaved = useMemo(() => result && file ? file.size - result.size : 0, [file, result]);

  useEffect(() => {
    if (!documentProxy || !showPreview) return;
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel: () => void } | null = null;
    void (async () => {
      setIsPreviewLoading(true);
      setPreview(null);
      try {
        const page = await documentProxy.getPage(currentPage);
        const rotation = rotations[currentPage - 1] ?? 0;
        const pageBounds = page.getViewport({ scale: 1, rotation });
        const previewScale = Math.min(0.42, 300 / Math.max(pageBounds.width, pageBounds.height));
        const viewport = page.getViewport({ scale: previewScale, rotation });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const context = canvas.getContext("2d");
        if (context) {
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          renderTask = page.render({ canvas, canvasContext: context, viewport });
          await renderTask.promise;
          if (!cancelled) setPreview({ page: currentPage, image: canvas.toDataURL("image/jpeg", 0.68) });
        }
        page.cleanup();
      } catch {
        if (!cancelled) setError("This page preview could not be rendered. The PDF may still be usable.");
      } finally {
        if (!cancelled) setIsPreviewLoading(false);
      }
    })();
    return () => { cancelled = true; renderTask?.cancel(); };
  }, [documentProxy, showPreview, currentPage, rotations]);

  useEffect(() => () => { void loadingTaskRef.current?.destroy().catch(() => undefined); }, []);
  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url); }, [result?.url]);

  async function chooseFile(next: File | undefined) {
    const loadSequence = ++loadSequenceRef.current;
    setError(""); setResult(null); setPreview(null); setRotations([]); setDocumentProxy(null); setShowPreview(false); setCurrentPage(1);
    const previousTask = loadingTaskRef.current;
    loadingTaskRef.current = null;
    if (previousTask) await previousTask.destroy().catch(() => undefined);
    if (loadSequence !== loadSequenceRef.current) return;
    if (!next) { setFile(null); setFileName(""); setIsOpeningFile(false); setIsPreviewLoading(false); setProgress(""); return; }
    if (!(next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf"))) {
      setFile(null); setError("Choose a PDF file to continue."); return;
    }
    if (next.size === 0 || next.size > MAX_FILE_SIZE) {
      setFile(null); setError(next.size === 0 ? "This file is empty. Choose another PDF." : "The PDF must be 100 MB or smaller."); return;
    }
    setFile(next);
    setFileName(next.name.replace(/\.pdf$/i, ""));
    setIsOpeningFile(true); setProgress("Opening your PDF...");
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const data = await next.arrayBuffer();
      if (loadSequence !== loadSequenceRef.current) return;
      const task = pdfjs.getDocument({ data });
      loadingTaskRef.current = task;
      const doc = await task.promise;
      if (loadSequence !== loadSequenceRef.current) { await task.destroy(); return; }
      setRotations(Array(doc.numPages).fill(0));
      setIsOpeningFile(false);
      setProgress("");
      setDocumentProxy(doc);
    } catch {
      if (loadSequence !== loadSequenceRef.current) return;
      const task = loadingTaskRef.current;
      loadingTaskRef.current = null;
      if (task) void task.destroy().catch(() => undefined);
      setFile(null); setError("Unable to open this PDF. Check that it is valid and not password-protected.");
      setIsOpeningFile(false); setProgress("");
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    void chooseFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function rotatePage(index: number) {
    setError(""); setResult(null);
    setRotations((current) => current.map((rotation, pageIndex) => pageIndex === index ? (rotation + 90) % 360 : rotation));
  }

  function clearFile() { void chooseFile(undefined); }

  async function compress() {
    if (!file || !documentProxy) return;
    setIsCompressing(true); setError(""); setResult(null);
    const selected = PRESETS[preset];
    try {
      const { PDFDocument } = await import("pdf-lib");
      const output = await PDFDocument.create();
      for (let pageNo = 1; pageNo <= documentProxy.numPages; pageNo++) {
        setProgress(`Compressing page ${pageNo} of ${documentProxy.numPages}...`);
        const sourcePage = await documentProxy.getPage(pageNo);
        const rotation = rotations[pageNo - 1] ?? 0;
        const pageBounds = sourcePage.getViewport({ scale: 1, rotation });
        const pixelLimitScale = Math.min(1, 6000 / Math.max(pageBounds.width * selected.dpi / 72, pageBounds.height * selected.dpi / 72), Math.sqrt(16_000_000 / (pageBounds.width * pageBounds.height * (selected.dpi / 72) ** 2)));
        const viewport = sourcePage.getViewport({ scale: selected.dpi / 72 * pixelLimitScale, rotation });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is unavailable.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await sourcePage.render({ canvas, canvasContext: context, viewport }).promise;
        const image = await output.embedJpg(await (await canvasBlob(canvas, selected.quality)).arrayBuffer());
        const pageWidth = pageBounds.width;
        const pageHeight = pageBounds.height;
        const page = output.addPage([pageWidth, pageHeight]);
        page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
        canvas.width = 1; canvas.height = 1;
        sourcePage.cleanup();
      }
      setProgress("Preparing your download...");
      const bytes = await output.save({ useObjectStreams: true });
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResult({ url, size: blob.size, name: safePdfName(fileName) });
      setProgress("");
    } catch {
      setError("Unable to compress this PDF. Check that it is not password-protected and try again.");
      setProgress("");
    } finally { setIsCompressing(false); }
  }

  return <>
  <ToolShell title="Compress PDF" description="Choose a compression level, review and rotate pages, then download an optimized PDF. Your document stays on your device.">
    <div className="merge-tool">
      <div className="upload-area">
        <input ref={inputRef} className="visually-hidden" id="compress-pdf-file" type="file" accept="application/pdf,.pdf" onChange={handleFileChange} />
        <div className="upload-icon"><Upload size={25} /></div>
        <h2>{file ? file.name : "Choose a PDF file"}</h2>
        <p>{file ? `${formatSize(file.size)} · ${pageCount || "…"} pages` : "Select a PDF to preview its pages and choose a compression level."}</p>
        <button type="button" className="primary-button" onClick={() => inputRef.current?.click()} disabled={isCompressing}><FileText size={18} />{file ? "Choose another PDF" : "Select PDF"}</button>
        {file && <button type="button" className="text-button remove-pdf-button" onClick={clearFile} disabled={isCompressing}><Trash2 size={16} /> Remove selected PDF</button>}
        <span className="upload-note">PDF only · Maximum 100 MB · Files stay in your browser</span>
      </div>

      {file && documentProxy && <>
        <section className="compress-section" aria-labelledby="compress-level-heading">
          <div className="compress-section-heading"><h2 id="compress-level-heading">Choose compression level</h2><p>Each level converts pages to images. Text will no longer be selectable or searchable.</p></div>
          <div className="compression-options" role="radiogroup" aria-label="Compression level">
            {(Object.entries(PRESETS) as [PresetKey, (typeof PRESETS)[PresetKey]][]).map(([key, option]) => <label className={`compression-option ${preset === key ? "compression-option-selected" : ""}`} key={key}>
              <input type="radio" name="compression-level" value={key} checked={preset === key} onChange={() => { setPreset(key); setResult(null); }} disabled={anyBusy} />
              <span className="compression-option-copy"><strong>{option.label}</strong><small>{option.detail}</small></span>
            </label>)}
          </div>
        </section>

        <section className="compress-section" aria-labelledby="page-preview-heading">
          <div className="compress-section-heading"><h2 id="page-preview-heading">Review and rotate pages <span className="page-count">{pageCount}</span></h2><p>Page previews are optional. Only the page you open is rendered; navigate through the PDF one page at a time.</p></div>
          <button type="button" className="button secondary preview-toggle" aria-expanded={showPreview} onClick={() => { setShowPreview((visible) => !visible); setPreview(null); if (showPreview) { setIsPreviewLoading(false); setProgress(""); } }} disabled={isCompressing}>
            {showPreview ? "Hide page preview" : "View pages"}
          </button>
          {showPreview && <div className="page-preview-viewer">
            <div className="page-preview-controls">
              <button type="button" className="rotate-button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={anyBusy || currentPage <= 1} aria-label="Previous page"><ChevronLeft size={16} /> Previous</button>
              <label htmlFor="preview-page-number">Page</label>
              <select id="preview-page-number" className="field page-select" value={currentPage} onChange={(event) => setCurrentPage(Number(event.target.value))} disabled={anyBusy}>
                {Array.from({ length: pageCount }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} of {pageCount}</option>)}
              </select>
              <button type="button" className="rotate-button" onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))} disabled={anyBusy || currentPage >= pageCount} aria-label="Next page">Next <ChevronRight size={16} /></button>
            </div>
            {(preview || isPreviewLoading) && <article className="pdf-preview-card current-page-preview">
              <div className="pdf-preview-image-wrap">
                {preview ? <img src={preview.image} alt={`Preview of page ${preview.page}`} className="pdf-preview-image" /> : <div className="pdf-preview-loader" role="status" aria-live="polite"><LoaderCircle size={25} className="animate-spin" /><span>Loading page {currentPage}...</span></div>}
              </div>
              <div className="pdf-preview-footer"><span>Page {currentPage} of {pageCount}</span><button type="button" className="rotate-button" onClick={() => rotatePage(currentPage - 1)} disabled={anyBusy} aria-label={`Rotate page ${currentPage} clockwise`}><RotateCw size={15} /> Rotate page</button></div>
            </article>}
          </div>}
        </section>

        <section className="compress-section" aria-labelledby="output-name-heading">
          <div className="compress-section-heading"><h2 id="output-name-heading">Name your compressed PDF</h2><p>Click the file name and edit it before downloading.</p></div>
          <label className="field-label" htmlFor="compressed-file-name">File name</label>
          <div className="filename-input-wrap"><input id="compressed-file-name" className="field" value={fileName} onChange={(event) => { setFileName(event.target.value); setResult(null); }} maxLength={100} disabled={anyBusy} /><span>.pdf</span></div>
        </section>

        <button type="button" className="primary-button merge-button" onClick={compress} disabled={anyBusy}>
          {isCompressing ? <><LoaderCircle size={18} className="animate-spin" /> Compressing...</> : <><FileText size={18} /> Compress PDF</>}
        </button>
      </>}

      {progress && <div className="tool-status" role="status" aria-live="polite"><LoaderCircle size={18} className="animate-spin" /><span>{progress}</span></div>}
      {error && <div className="tool-error" role="alert">{error}</div>}
      {result && file && <div className="compress-result" role="status">
        <div><h2>Your compressed PDF is ready</h2><p>Original: {formatSize(file.size)} · New: {formatSize(result.size)}{totalSaved > 0 ? ` · ${formatSize(totalSaved)} ${result.size < file.size ? "smaller" : "larger"}` : ""}</p></div>
        <a className="primary-button" href={result.url} download={result.name}><Download size={18} /> Download {result.name}</a>
      </div>}

      <div className="privacy-note"><FileText size={17} /><p>Your PDF is processed locally in your browser. Compression rasterizes pages and can reduce text clarity; choose Less Compress for higher visual quality. Maximum file size: 100 MB.</p></div>
    </div>
  </ToolShell>
  <ToolHowToFaq {...compressPdfGuide} />
  </>;
}
