"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Download, Image as ImageIcon, LoaderCircle, Upload } from "lucide-react";
import ToolShell from "@/components/ToolShell";
import ToolHowToFaq from "@/components/ToolHowToFaq";
import { jpgToPngGuide } from "@/lib/tool-guides";

type Progress = { value: number; label: string };

export default function JpgToPngPage() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [outputUrl, setOutputUrl] = useState("");
  const [outputSize, setOutputSize] = useState(0);
  const [error, setError] = useState("");
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (sourceUrl) URL.revokeObjectURL(sourceUrl); }, [sourceUrl]);
  useEffect(() => () => { if (outputUrl) URL.revokeObjectURL(outputUrl); }, [outputUrl]);

  function chooseFile(next: File | undefined) {
    setError(""); setOutputUrl(""); setOutputSize(0); setProgress(null);
    if (!next) { setFile(null); setSourceUrl(""); return; }
    if (!(next.type === "image/jpeg" || /\.(jpe?g)$/i.test(next.name))) {
      setFile(null); setSourceUrl(""); setError("Choose a JPG or JPEG image to continue."); return;
    }
    if (next.size === 0) { setFile(null); setSourceUrl(""); setError("This image is empty. Choose another JPG."); return; }
    setFile(next);
    setSourceUrl(URL.createObjectURL(next));
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.target.files?.[0]);
    event.target.value = "";
  }

  async function convert() {
    if (!file || converting) return;
    setConverting(true); setError(""); setOutputUrl(""); setOutputSize(0);
    setProgress({ value: 2, label: "Reading JPG image..." });
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = (event) => {
          if (event.lengthComputable) setProgress({ value: Math.max(2, Math.round((event.loaded / event.total) * 40)), label: "Reading JPG image..." });
        };
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Image could not be read."));
        reader.onerror = () => reject(new Error("Image could not be read."));
        reader.readAsDataURL(file);
      });

      setProgress({ value: 48, label: "Decoding image..." });
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 50_000_000) throw new Error("Image is too large to convert in this browser.");

      setProgress({ value: 65, label: "Preparing PNG canvas..." });
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      context.drawImage(image, 0, 0);

      setProgress({ value: 82, label: "Encoding PNG..." });
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("PNG conversion failed.")), "image/png"));
      canvas.width = 1; canvas.height = 1;
      setOutputSize(blob.size);
      setOutputUrl(URL.createObjectURL(blob));
      setProgress({ value: 100, label: "Conversion complete" });
    } catch {
      setError("This JPG could not be converted. Try another image file.");
      setProgress(null);
    } finally {
      setConverting(false);
    }
  }

  const downloadName = `${file?.name.replace(/\.jpe?g$/i, "") || "image"}.png`;

  return <>
  <ToolShell title="JPG to PNG" description="Convert a JPG or JPEG image to PNG format and download the new image. Conversion happens in your browser.">
    <div className="merge-tool jpg-to-png-tool">
      <div className="upload-area jpg-upload-area">
        <input ref={inputRef} className="visually-hidden" id="jpg-to-png-file" type="file" accept="image/jpeg,.jpg,.jpeg" onChange={handleFileChange} disabled={converting} />
        <div className="upload-icon"><Upload size={25} /></div>
        <h2>{file ? file.name : "Choose a JPG image"}</h2>
        <p>{file ? `${(file.size / 1024).toFixed(1)} KB · ${file.type || "JPEG image"}` : "Select a JPG or JPEG file to preview and convert it to PNG."}</p>
        <button type="button" className="primary-button" onClick={() => inputRef.current?.click()} disabled={converting}><ImageIcon size={18} />{file ? "Choose another image" : "Select JPG image"}</button>
        {file && <button type="button" className="text-button jpg-remove-button" onClick={() => chooseFile(undefined)} disabled={converting}>Remove selected image</button>}
        <span className="upload-note">JPG or JPEG only · Files stay in your browser</span>
      </div>

      <section className="jpg-preview-section" aria-label="Image preview">
        <div className="jpg-preview-card">
          <div className="jpg-preview-heading"><h2>JPG preview</h2><span>Original</span></div>
          <div className="jpg-preview-stage">
            {sourceUrl ? <img src={sourceUrl} alt={`Preview of ${file?.name ?? "selected JPG"}`} /> : <div className="jpg-preview-placeholder"><ImageIcon size={27} /><span>Your selected image will appear here</span></div>}
          </div>
          <p className="jpg-preview-caption">{file ? file.name : "No image selected"}</p>
        </div>
        <div className="jpg-preview-card">
          <div className="jpg-preview-heading"><h2>PNG preview</h2><span>{outputUrl ? "Converted" : "Output"}</span></div>
          <div className="jpg-preview-stage">
            {outputUrl ? <img src={outputUrl} alt={`PNG preview of ${downloadName}`} /> : <div className="jpg-preview-placeholder"><ImageIcon size={27} /><span>{converting ? "Creating your PNG preview..." : "Your PNG will appear here"}</span></div>}
          </div>
          <p className="jpg-preview-caption">{outputUrl ? `${downloadName} · ${(outputSize / 1024).toFixed(1)} KB` : "Ready after conversion"}</p>
        </div>
      </section>

      <div className="jpg-actions">
        <button type="button" className="primary-button" onClick={convert} disabled={!file || converting}>
          {converting ? <><LoaderCircle size={18} className="animate-spin" /> Converting...</> : "Convert to PNG"}
        </button>
        <a className={`primary-button ${!outputUrl ? "jpg-download-disabled" : ""}`} href={outputUrl || undefined} download={downloadName} aria-disabled={!outputUrl} onClick={(event) => { if (!outputUrl) event.preventDefault(); }}>
          <Download size={18} /> Download PNG
        </a>
      </div>

      <div className={`jpg-progress-slot ${converting || progress?.value === 100 ? "jpg-progress-visible" : ""}`} aria-live="polite">
        {progress && <div className="jpg-progress-card" role="status">
          <div className="jpg-progress-label"><span>{progress.label}</span><span>{progress.value}%</span></div>
          <div className="jpg-progress-track" role="progressbar" aria-label="Estimated conversion progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.value}><span style={{ width: `${progress.value}%` }} /></div>
          {progress.value === 100 && <p>Your PNG is ready to download. Converting formats does not restore image detail lost in JPEG compression.</p>}
        </div>}
        {!progress && <div className="jpg-progress-idle"><span>Conversion progress</span><span>Progress appears here while your image is being prepared.</span></div>}
      </div>

      {error && <div className="tool-error" role="alert">{error}</div>}
      <div className="privacy-note"><ImageIcon size={17} /><p>Your image is converted locally in your browser and is not uploaded to Toolio.</p></div>
    </div>
  </ToolShell>
  <ToolHowToFaq {...jpgToPngGuide} />
  </>;
}
