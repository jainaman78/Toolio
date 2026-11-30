"use client";

import { useEffect, useState } from "react";
import type { DragEvent } from "react";
import { Download, Eye, EyeOff, FileKey2, LoaderCircle, ShieldCheck } from "lucide-react";
import ToolShell from "@/components/ToolShell";
import ToolHowToFaq from "@/components/ToolHowToFaq";
import { runQpdfInBrowser } from "@/lib/qpdf-browser";
import { protectPdfGuide } from "@/lib/tool-guides";

const MAX_FILE_SIZE = 100 * 1024 * 1024;
function baseName(name: string) { return name.replace(/\.pdf$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/[. ]+$/g, "").trim() || "document"; }
function makeOwnerPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function ProtectPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sourcePassword, setSourcePassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);

  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url); }, [result?.url]);

  function chooseFile(next: File | undefined) {
    setError(""); setResult(null); setSourcePassword("");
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

  const passwordIssue = password.length < 8 ? "Use at least 8 characters for the open password." : password !== confirmPassword ? "The passwords do not match." : "";

  async function protect() {
    if (!file || busy || passwordIssue) return;
    setBusy(true); setError(""); setResult(null); setProgress("Starting secure PDF engine...");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ownerPassword = makeOwnerPassword();
      setProgress("Applying AES-256 password protection...");
      const qpdfArgs = [
        ...(sourcePassword ? [`--password=${sourcePassword}`] : []),
        "--encrypt",
        `--user-password=${password}`,
        `--owner-password=${ownerPassword}`,
        "--bits=256",
      ];
      const output = await runQpdfInBrowser(bytes, qpdfArgs, "protected.pdf");
      const blob = new Blob([output as BlobPart], { type: "application/pdf" });
      const name = `${baseName(file.name)}-protected.pdf`;
      setResult({ url: URL.createObjectURL(blob), size: blob.size, name });
      setPassword(""); setConfirmPassword("");
      setProgress("");
    } catch (failure) {
      const detail = failure instanceof Error ? failure.message : String(failure);
      const qpdfFailure = failure as Error & { code?: string; stderr?: string[] };
      const code = qpdfFailure.code;
      const stderr = qpdfFailure.stderr?.join(" ") ?? "";
      console.error("PDF protection failed:", failure);
      const diagnostic = `${detail} ${stderr}`.toLowerCase();
      if (/password|encrypted|encryption/.test(diagnostic)) {
        setError("Could not open this PDF. If it already has a password, enter its current password above; otherwise check that the PDF is valid.");
      } else if (/init|worker|wasm/.test(diagnostic)) {
        const reason = [code, detail].filter(Boolean).join(": ");
        setError(`The secure PDF engine could not start${reason ? ` (${reason})` : ""}. Check that this page can load its PDF worker and WASM files, then try again.`);
      } else {
        const reason = stderr || detail;
        setError(`Protection failed${code ? ` (${code})` : ""}. The PDF engine reported: ${reason.slice(0, 260)}`);
      }
      setProgress("");
    } finally { setBusy(false); }
  }

  return <>
  <ToolShell title="Protect PDF" description="Add a password to a PDF using AES-256 encryption. Your file is secured locally in your browser.">
    <div className="merge-tool">
      <div className={`upload-area ${dragging ? "upload-area-active" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={handleDrop}>
        <div className="upload-icon"><ShieldCheck size={25} /></div>
        <h2>{file ? file.name : "Choose a PDF to protect"}</h2>
        <p>{file ? `${(file.size / 1024).toFixed(1)} KB` : "Set an opening password to encrypt your PDF."}</p>
        <label className="primary-button" htmlFor="protect-pdf-file"><FileKey2 size={18} />{file ? "Choose another PDF" : "Select PDF"}</label>
        <input id="protect-pdf-file" className="visually-hidden" type="file" accept="application/pdf,.pdf" onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} disabled={busy} />
        <span className="upload-note">PDF only · Maximum 100 MB · AES-256 encryption · Files stay on your device</span>
      </div>

      {file && <>
        <div className="download-name-field">
          <label htmlFor="protect-source-password" className="field-label">Current PDF password <span className="muted">(only if the selected PDF is already locked)</span></label>
          <input id="protect-source-password" className="field" type="password" autoComplete="current-password" value={sourcePassword} onChange={(event) => setSourcePassword(event.target.value)} disabled={busy} placeholder="Leave blank for an unlocked PDF" />
        </div>
        <div className="download-name-field">
          <label htmlFor="protect-password" className="field-label">Password to open the PDF</label>
          <div className="password-input-wrap">
            <input id="protect-password" className="field" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} placeholder="At least 8 characters" />
            <button type="button" className="password-visibility-button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </div>
        <div className="download-name-field">
          <label htmlFor="protect-password-confirm" className="field-label">Confirm password</label>
          <input id="protect-password-confirm" className="field" type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} disabled={busy} placeholder="Enter the same password again" />
        </div>
        {passwordIssue && (password || confirmPassword) && <p className="muted password-hint">{passwordIssue}</p>}
        <button type="button" className="primary-button merge-button" onClick={protect} disabled={busy || !password || !confirmPassword || Boolean(passwordIssue)}>
          {busy ? <><LoaderCircle size={18} className="animate-spin" /> Protecting PDF...</> : <><ShieldCheck size={18} /> Protect PDF</>}
        </button>
      </>}

      {progress && <div className="tool-status" role="status" aria-live="polite"><LoaderCircle size={18} className="animate-spin" /><span>{progress}</span></div>}
      {error && <div className="tool-error" role="alert">{error}</div>}
      {result && <div className="compress-result" role="status">
        <div><h2>Your protected PDF is ready</h2><p>{result.name} · {(result.size / 1024).toFixed(1)} KB</p></div>
        <a className="primary-button" href={result.url} download={result.name}><Download size={18} /> Download PDF</a>
      </div>}

      <div className="privacy-note"><ShieldCheck size={17} /><p>Use a password you can safely share with intended readers. Toolio does not store the password or upload your PDF.</p></div>
    </div>
  </ToolShell>
  <ToolHowToFaq {...protectPdfGuide} />
  </>;
}
