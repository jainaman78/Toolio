"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, PointerEvent } from "react";
import { Download, FileSignature, LoaderCircle, PenLine, RotateCcw, Upload } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolShell from "@/components/ToolShell";
import ToolHowToFaq from "@/components/ToolHowToFaq";
import { signPdfGuide } from "@/lib/tool-guides";

const MAX_FILE_SIZE = 100 * 1024 * 1024;
function baseName(name: string) { return name.replace(/\.pdf$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/[. ]+$/g, "").trim() || "document"; }

export default function SignPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [signatureScope, setSignatureScope] = useState<"first" | "selected" | "all">("first");
  const [dragging, setDragging] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url); }, [result?.url]);

  async function chooseFile(next: File | undefined) {
    setError(""); setResult(null); setPageCount(0); setPageNumber(1);
    if (!next) { setFile(null); return; }
    if (!(next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf"))) {
      setFile(null); setError("Choose a PDF file to continue."); return;
    }
    if (!next.size || next.size > MAX_FILE_SIZE) {
      setFile(null); setError(!next.size ? "This file is empty. Choose another PDF." : "The PDF must be 100 MB or smaller."); return;
    }
    setBusy(true); setProgress("Checking PDF pages...");
    try {
      const pdf = await PDFDocument.load(await next.arrayBuffer());
      setFile(next); setPageCount(pdf.getPageCount());
    } catch {
      setFile(null); setError("Unable to read this PDF. It may be invalid or password-protected.");
    } finally { setBusy(false); setProgress(""); }
  }

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  }

  function startDrawing(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    event.preventDefault();
    context.strokeStyle = "#25241e";
    context.lineWidth = 6;
    context.lineCap = "round";
    context.lineJoin = "round";
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const { x, y } = point(event);
    context.beginPath(); context.moveTo(x, y); context.lineTo(x + 0.1, y + 0.1); context.stroke();
    setHasSignature(true);
  }

  function continueDrawing(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    event.preventDefault();
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const { x, y } = point(event);
    context.lineTo(x, y); context.stroke();
  }

  function stopDrawing() { drawingRef.current = false; }

  function clearSignature() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  }

  async function signPdf() {
    if (!file || !hasSignature || busy) return;
    setBusy(true); setError(""); setResult(null); setProgress("Adding your signature...");
    try {
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      const canvas = canvasRef.current;
      if (!canvas) throw new Error("Signature pad is unavailable.");
      const signatureBytes = await (await fetch(canvas.toDataURL("image/png"))).arrayBuffer();
      const signature = await pdf.embedPng(signatureBytes);
      const pages = signatureScope === "all" ? pdf.getPages() : [pdf.getPage(signatureScope === "first" ? 0 : pageNumber - 1)];
      pages.forEach((page) => {
        const targetWidth = Math.min(185, page.getWidth() * 0.34);
        const scale = targetWidth / signature.width;
        const width = signature.width * scale;
        const height = signature.height * scale;
        page.drawImage(signature, { x: page.getWidth() - width - 36, y: 36, width, height });
      });
      setProgress("Preparing signed PDF...");
      const bytes = await pdf.save({ useObjectStreams: true });
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const name = `${baseName(file.name)}-signed.pdf`;
      setResult({ url: URL.createObjectURL(blob), size: blob.size, name });
      setProgress("");
    } catch {
      setError("Could not add the signature. Try another PDF or redraw the signature.");
      setProgress("");
    } finally { setBusy(false); }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    void chooseFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false);
    void chooseFile(event.dataTransfer.files[0]);
  }

  return <>
  <ToolShell title="Sign PDF" description="Draw a signature and add it to a page of your PDF. Your document stays in your browser.">
    <div className="merge-tool">
      <div className={`upload-area ${dragging ? "upload-area-active" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={handleDrop}>
        <input ref={inputRef} className="visually-hidden" type="file" accept="application/pdf,.pdf" onChange={handleFileChange} disabled={busy} />
        <div className="upload-icon"><Upload size={25} /></div>
        <h2>{file ? file.name : "Choose a PDF to sign"}</h2>
        <p>{file ? `${pageCount} ${pageCount === 1 ? "page" : "pages"}` : "Upload a PDF, draw your signature and place it on the page."}</p>
        <button type="button" className="primary-button" onClick={() => inputRef.current?.click()} disabled={busy}><FileSignature size={18} />{file ? "Choose another PDF" : "Select PDF"}</button>
        <span className="upload-note">PDF only · Maximum 100 MB · Processed on your device</span>
      </div>

      {file && <>
        <section className="compress-section">
          <div className="compress-section-heading"><h2>Draw your signature</h2><p>Use a mouse, trackpad or touchscreen. It will be placed at the lower right of each page in the selected range.</p></div>
          <div className="signature-pad-wrap">
            <canvas ref={canvasRef} className="signature-pad" width={1000} height={280} aria-label="Draw your signature here" onPointerDown={startDrawing} onPointerMove={continueDrawing} onPointerUp={stopDrawing} onPointerCancel={stopDrawing} />
            {!hasSignature && <div className="signature-pad-hint"><PenLine size={18} /> Draw your signature here</div>}
          </div>
          <button type="button" className="text-button signature-clear-button" onClick={clearSignature} disabled={!hasSignature || busy}><RotateCcw size={15} /> Clear signature</button>
        </section>

        <fieldset className="signature-scope-fieldset" disabled={busy}>
          <legend>Apply signature to</legend>
          <div className="signature-scope-options" role="radiogroup" aria-label="Pages to sign">
            {([["first", "Front page"], ["selected", "One page"], ["all", "All pages"]] as const).map(([scope, label]) => <label className={`signature-scope-option ${signatureScope === scope ? "signature-scope-option-active" : ""}`} key={scope}>
              <input type="radio" name="signature-scope" value={scope} checked={signatureScope === scope} onChange={() => setSignatureScope(scope)} />
              <span>{label}</span>
            </label>)}
          </div>
        </fieldset>
        {signatureScope === "selected" && <div className="download-name-field">
          <label htmlFor="signature-page" className="field-label">Page to sign</label>
          <select id="signature-page" className="field" value={pageNumber} onChange={(event) => setPageNumber(Number(event.target.value))} disabled={busy}>
            {Array.from({ length: pageCount }, (_, index) => <option key={index + 1} value={index + 1}>Page {index + 1} of {pageCount}</option>)}
          </select>
        </div>}
        <button type="button" className="primary-button merge-button" onClick={signPdf} disabled={busy || !hasSignature}>
          {busy ? <><LoaderCircle size={18} className="animate-spin" /> Signing PDF...</> : <><FileSignature size={18} /> Sign PDF</>}
        </button>
      </>}

      {progress && <div className="tool-status" role="status" aria-live="polite"><LoaderCircle size={18} className="animate-spin" /><span>{progress}</span></div>}
      {error && <div className="tool-error" role="alert">{error}</div>}
      {result && <div className="compress-result" role="status">
        <div><h2>Your signed PDF is ready</h2><p>{result.name} · {(result.size / 1024).toFixed(1)} KB</p></div>
        <a className="primary-button" href={result.url} download={result.name}><Download size={18} /> Download PDF</a>
      </div>}

      <div className="privacy-note"><FileSignature size={17} /><p>This adds a visible signature image. It is not a certificate-based cryptographic signature. PDF processing stays on your device.</p></div>
    </div>
  </ToolShell>
  <ToolHowToFaq {...signPdfGuide} />
  </>;
}
