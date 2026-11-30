"use client";

import { useEffect, useState } from "react";
import type { DragEvent } from "react";
import { Download, FileKey2, LoaderCircle, UnlockKeyhole } from "lucide-react";
import ToolShell from "@/components/ToolShell";
import ToolHowToFaq from "@/components/ToolHowToFaq";
import { runQpdfInBrowser } from "@/lib/qpdf-browser";
import { unlockPdfGuide } from "@/lib/tool-guides";

const MAX_FILE_SIZE = 100 * 1024 * 1024;
function baseName(name: string) { return name.replace(/\.pdf$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/[. ]+$/g, "").trim() || "document"; }

export default function UnlockPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);

  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url); }, [result?.url]);

  function chooseFile(next: File | undefined) {
    setError(""); setPassword(""); setResult(null);
    if (!next) { setFile(null); return; }
    if (!(next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf"))) {
      setFile(null); setError("Choose a PDF file to continue.");
    } else if (!next.size || next.size > MAX_FILE_SIZE) {
      setFile(null); setError(!next.size ? "This file is empty. Choose another PDF." : "The PDF must be 100 MB or smaller.");
    } else setFile(next);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  }

  async function unlock() {
    if (!file || busy) return;
    setBusy(true); setError(""); setResult(null); setProgress("Starting secure PDF engine...");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress("Checking the password and removing encryption...");
      const outputName = "unlocked.pdf";
      const output = await runQpdfInBrowser(bytes, [`--password=${password}`, "--decrypt"], outputName);
      const blob = new Blob([output as BlobPart], { type: "application/pdf" });
      const name = `${baseName(file.name)}-unlocked.pdf`;
      setResult({ url: URL.createObjectURL(blob), size: blob.size, name });
      setPassword("");
      setProgress("");
    } catch {
      setError("Unlocking failed. Check the password and make sure this is a valid, supported PDF.");
      setProgress("");
    } finally { setBusy(false); }
  }

  return <>
  <ToolShell title="Unlock PDF" description="Remove password encryption from a PDF when you know its password. Your file is processed on your device.">
    <div className="merge-tool">
      <div className={`upload-area ${dragging ? "upload-area-active" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={handleDrop}>
        <div className="upload-icon"><UnlockKeyhole size={25} /></div>
        <h2>{file ? file.name : "Choose a locked PDF"}</h2>
        <p>{file ? `${(file.size / 1024).toFixed(1)} KB` : "Select a password-protected PDF to remove its opening password."}</p>
        <label className="primary-button" htmlFor="unlock-pdf-file"><FileKey2 size={18} />{file ? "Choose another PDF" : "Select PDF"}</label>
        <input id="unlock-pdf-file" className="visually-hidden" type="file" accept="application/pdf,.pdf" onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} disabled={busy} />
        <span className="upload-note">PDF only · Maximum 100 MB · The password is used locally and is not saved</span>
      </div>

      {file && <>
        <div className="download-name-field">
          <label htmlFor="unlock-password" className="field-label">PDF password</label>
          <input id="unlock-password" className="field" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} placeholder="Enter the current PDF password" />
        </div>
        <button type="button" className="primary-button merge-button" onClick={unlock} disabled={busy || !password}>
          {busy ? <><LoaderCircle size={18} className="animate-spin" /> Unlocking PDF...</> : <><UnlockKeyhole size={18} /> Unlock PDF</>}
        </button>
      </>}

      {progress && <div className="tool-status" role="status" aria-live="polite"><LoaderCircle size={18} className="animate-spin" /><span>{progress}</span></div>}
      {error && <div className="tool-error" role="alert">{error}</div>}
      {result && <div className="compress-result" role="status">
        <div><h2>Your unlocked PDF is ready</h2><p>{result.name} · {(result.size / 1024).toFixed(1)} KB</p></div>
        <a className="primary-button" href={result.url} download={result.name}><Download size={18} /> Download PDF</a>
      </div>}

      <div className="privacy-note"><FileKey2 size={17} /><p>Unlock only PDFs you are authorized to access. Decryption runs locally in your browser; no file or password is uploaded.</p></div>
    </div>
  </ToolShell>
  <ToolHowToFaq {...unlockPdfGuide} />
  </>;
}
