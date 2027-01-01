"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { CheckCircle2, Download, FileOutput, FileUp, LoaderCircle, Upload } from "lucide-react";
import ToolShell from "@/components/ToolShell";
import ToolHowToFaq from "@/components/ToolHowToFaq";
import {
  excelToPdf,
  pdfToExcel,
  pdfToPowerPoint,
  rasterizeSvg,
} from "@/lib/conversion-engine";

export type ConversionKind = "image-to-svg" | "svg-to-image" | "pdf-to-powerpoint" | "powerpoint-to-pdf" | "pdf-to-excel" | "excel-to-pdf";

type Guide = {
  howToTitle: string;
  description: string;
  steps: Array<{ title: string; description: string }>;
  faqs: Array<{ question: string; answer: string }>;
};

const guides: Record<ConversionKind, Guide> = {
  "image-to-svg": {
    howToTitle: "How to wrap an image in SVG",
    description: "Keep the image’s original appearance inside an SVG file.",
    steps: [
      { title: "Choose an image", description: "Select a JPEG, PNG, WebP, GIF or other browser-supported image." },
      { title: "Create the SVG", description: "Toolio embeds the original image data and its dimensions in an SVG container." },
      { title: "Download the file", description: "Save the new SVG file to your device." },
    ],
    faqs: [
      { question: "Does this trace the image into vector shapes?", answer: "No. It packages the raster image inside an SVG container. The visible pixels remain raster, so this does not make a logo or photo editable vector artwork." },
      { question: "Will the image look different?", answer: "The SVG uses the original image data and dimensions, so it should display the same image in SVG-compatible viewers." },
      { question: "Is the image uploaded?", answer: "No. The conversion runs locally in your browser." },
    ],
  },
  "svg-to-image": {
    howToTitle: "How to convert SVG to an image",
    description: "Render an SVG graphic as a PNG, JPEG or WebP image.",
    steps: [
      { title: "Choose an SVG", description: "Select an SVG file from your device." },
      { title: "Choose an image format", description: "Pick PNG for transparency or JPEG/WebP for a compressed raster image." },
      { title: "Convert and download", description: "Create the raster image in your browser and download it." },
    ],
    faqs: [
      { question: "Which formats can I export?", answer: "You can export PNG, JPEG or WebP. JPEG uses a white background where the SVG is transparent." },
      { question: "Can I choose the output size?", answer: "The output uses the SVG’s declared width and height. If those are missing, the converter uses the SVG viewBox or a standard fallback size." },
      { question: "Is my SVG uploaded?", answer: "No. The SVG is rendered locally in your browser." },
    ],
  },
  "pdf-to-powerpoint": {
    howToTitle: "How to convert PDF to PowerPoint",
    description: "Turn each PDF page into a slide in a new PowerPoint presentation.",
    steps: [
      { title: "Choose a PDF", description: "Select a PDF with up to 80 pages." },
      { title: "Create the slides", description: "Toolio renders each page and places it on its own PowerPoint slide." },
      { title: "Download the presentation", description: "Save the generated PPTX file to your device." },
    ],
    faqs: [
      { question: "Can I edit the text and objects on the slides?", answer: "Each slide is a page image, so the original page appearance is retained but its text and objects are not individually editable." },
      { question: "How many pages can I convert?", answer: "The browser converter supports up to 80 PDF pages per presentation." },
      { question: "Is my PDF uploaded?", answer: "No. Pages are rendered in your browser and packaged there." },
    ],
  },
  "powerpoint-to-pdf": {
    howToTitle: "How to convert PowerPoint to PDF",
    description: "Render complete PPTX slide layouts in the browser and package them as high-resolution PDF pages.",
    steps: [
      { title: "Choose a PPTX file", description: "Select a PowerPoint presentation in .pptx format." },
      { title: "Render the slides", description: "Toolio renders each slide, including supported text, charts, shapes, images and layout, into a PDF page." },
      { title: "Download your PDF", description: "Save the converted PDF to your device." },
    ],
    faqs: [
      { question: "Will the PDF exactly match PowerPoint?", answer: "The browser renderer supports many common slide elements, including text, shapes, tables, images and 2D charts. Differences can remain in unsupported PowerPoint features, chart layout, SmartArt and fonts that are unavailable in the browser." },
      { question: "Can I select or edit the slide text in the PDF?", answer: "Each PDF page is a high-resolution image of its rendered slide, so the visual layout is retained but slide text and objects are not individually selectable." },
      { question: "Does it accept older .ppt files?", answer: "This tool supports .pptx files. Save older presentations as .pptx before converting." },
      { question: "Is the presentation uploaded?", answer: "No. The file is processed locally in your browser." },
    ],
  },
  "pdf-to-excel": {
    howToTitle: "How to convert PDF to Excel",
    description: "Extract selectable PDF text into worksheet cells arranged by page and position.",
    steps: [
      { title: "Choose a PDF", description: "Select a PDF with selectable text. Scanned pages need OCR before their text can be extracted." },
      { title: "Extract page text", description: "Text is grouped by its approximate position, with a separate worksheet for each page." },
      { title: "Download the workbook", description: "Save the extracted data as an Excel-compatible XLSX file." },
    ],
    faqs: [
      { question: "Does this convert scanned tables with OCR?", answer: "No. It extracts text already present in the PDF and does not recognize text in page images." },
      { question: "Will the spreadsheet match the PDF table exactly?", answer: "The converter groups text using its page position. Complex layouts, merged cells and irregular tables may need cleanup in Excel." },
      { question: "How are pages organized?", answer: "Each PDF page becomes its own worksheet in the XLSX workbook." },
    ],
  },
  "excel-to-pdf": {
    howToTitle: "How to convert Excel to PDF",
    description: "Turn values from an XLSX workbook into printable PDF table pages.",
    steps: [
      { title: "Choose an XLSX workbook", description: "Select an Excel .xlsx file from your device." },
      { title: "Create PDF pages", description: "Toolio reads worksheet values and places them in simple table layouts." },
      { title: "Download the PDF", description: "Save the converted document to your device." },
    ],
    faqs: [
      { question: "Are Excel fonts, colors and print settings preserved?", answer: "No. The converter creates a clean table from cell values; detailed Excel formatting, charts, formulas and print settings are not reproduced." },
      { question: "Does it support .xls files?", answer: "This tool accepts .xlsx workbooks. Open older .xls files in Excel and save them as .xlsx first." },
      { question: "Is my workbook uploaded?", answer: "No. Workbook values are read and converted locally in your browser." },
    ],
  },
};

const config: Record<ConversionKind, { title: string; description: string; accept: string; inputName: string; button: string; suffix: string; limit: string }> = {
  "image-to-svg": { title: "Image to SVG", description: "Wrap a JPG, PNG, WebP or other image in an SVG file. This keeps the image raster; it does not trace it into editable vector shapes.", accept: "image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif", inputName: "image", button: "Convert to SVG", suffix: "svg", limit: "100 MB" },
  "svg-to-image": { title: "SVG to Image", description: "Render an SVG file as a PNG, JPEG or WebP image. Conversion stays in your browser.", accept: "image/svg+xml,.svg", inputName: "SVG image", button: "Convert image", suffix: "png", limit: "25 MB" },
  "pdf-to-powerpoint": { title: "PDF to PowerPoint", description: "Create a PPTX presentation with one image-backed slide for each PDF page.", accept: "application/pdf,.pdf", inputName: "PDF", button: "Convert to PowerPoint", suffix: "pptx", limit: "100 MB" },
  "powerpoint-to-pdf": { title: "PowerPoint to PDF", description: "Render PPTX slides in your browser and export them as high-resolution PDF pages. Some advanced PowerPoint features may look different.", accept: "application/vnd.openxmlformats-officedocument.presentationml.presentation,.pptx", inputName: "PowerPoint presentation", button: "Convert to PDF", suffix: "pdf", limit: "100 MB" },
  "pdf-to-excel": { title: "PDF to Excel", description: "Extract selectable text from PDF pages into an XLSX workbook, with one worksheet per page.", accept: "application/pdf,.pdf", inputName: "PDF", button: "Convert to Excel", suffix: "xlsx", limit: "100 MB" },
  "excel-to-pdf": { title: "Excel to PDF", description: "Convert cell values from an XLSX workbook into clean, printable PDF tables.", accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx", inputName: "Excel workbook", button: "Convert to PDF", suffix: "pdf", limit: "100 MB" },
};

async function renderPowerPointToPdf(input: ArrayBuffer, report: (message: string) => void) {
  const [{ parseZip, buildPresentation, renderSlide, RECOMMENDED_ZIP_LIMITS }, { toBlob }, { PDFDocument }] = await Promise.all([
    import("@aiden0z/pptx-renderer"),
    import("html-to-image"),
    import("pdf-lib"),
  ]);
  const files = await parseZip(input, RECOMMENDED_ZIP_LIMITS);
  const presentation = buildPresentation(files);
  const slides = presentation.slides.filter((slide) => !slide.hidden);
  if (!slides.length) throw new Error("This presentation has no visible slides to export.");
  if (slides.length > 100) throw new Error("PDF export is limited to 100 visible presentation slides.");

  const pageWidth = 960;
  const pageHeight = pageWidth * presentation.height / presentation.width;
  const pdf = await PDFDocument.create();
  pdf.setTitle("PowerPoint presentation");
  pdf.setProducer("Toolio browser converter");
  const stage = window.document.createElement("div");
  Object.assign(stage.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: `${presentation.width}px`,
    height: `${presentation.height}px`,
    overflow: "hidden",
    pointerEvents: "none",
  });
  window.document.body.appendChild(stage);

  try {
    for (let index = 0; index < slides.length; index += 1) {
      report(`Rendering slide ${index + 1} of ${slides.length}...`);
      const handle = renderSlide(presentation, slides[index], {
        externalMedia: "block",
        onNodeError: (nodeId, error) => console.warn(`PowerPoint slide ${index + 1} element ${nodeId} could not be rendered:`, error),
      });
      stage.replaceChildren(handle.element);
      try {
        await handle.ready;
        await window.document.fonts.ready;
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        const imageBlob = await toBlob(handle.element, {
          width: presentation.width,
          height: presentation.height,
          pixelRatio: 2.5,
          waitForFonts: true,
        });
        if (!imageBlob) throw new Error(`Slide ${index + 1} could not be captured.`);
        const image = await pdf.embedPng(await imageBlob.arrayBuffer());
        const page = pdf.addPage([pageWidth, pageHeight]);
        page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
      } finally {
        handle.dispose();
        stage.replaceChildren();
      }
    }
    report("Packaging the PDF...");
    return pdf.save({ useObjectStreams: true });
  } finally {
    stage.remove();
  }
}

function safeBaseName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/[. ]+$/g, "").trim() || "converted-file";
}

function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("The image could not be read."));
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });
}

async function imageToSvg(file: File) {
  const dataUrl = await readDataUrl(file);
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  if (image.naturalWidth * image.naturalHeight > 64_000_000) throw new Error("This image is too large to convert in the browser.");
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="${dataUrl}" width="${width}" height="${height}" preserveAspectRatio="none"/></svg>`;
  return new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
}

function isPdf(input: ConversionKind) {
  return input === "pdf-to-powerpoint" || input === "pdf-to-excel";
}

export default function ConversionTool({ kind }: { kind: ConversionKind }) {
  const detail = config[kind];
  const guide = guides[kind];
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [output, setOutput] = useState<{ url: string; name: string; size: number } | null>(null);
  const [format, setFormat] = useState<"image/png" | "image/jpeg" | "image/webp">("image/png");

  useEffect(() => () => {
    if (output?.url) URL.revokeObjectURL(output.url);
  }, [output?.url]);

  useEffect(() => () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  function chooseFile(next: File | undefined) {
    setError("");
    setOutput(null);
    setSourceUrl(next && (kind === "image-to-svg" || kind === "svg-to-image" || isPdf(kind)) ? URL.createObjectURL(next) : "");
    if (!next) {
      setFile(null);
      return;
    }
    const valid = kind === "image-to-svg"
      ? next.type !== "image/svg+xml" && /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(next.name)
      : kind === "svg-to-image"
        ? next.type === "image/svg+xml" || next.name.toLowerCase().endsWith(".svg")
        : isPdf(kind)
          ? next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf")
          : kind === "powerpoint-to-pdf"
            ? next.name.toLowerCase().endsWith(".pptx")
            : next.name.toLowerCase().endsWith(".xlsx");
    if (!valid) {
      setFile(null);
      setError(`Choose a supported ${detail.inputName} file to continue.`);
      return;
    }
    if (!next.size || next.size > 100 * 1024 * 1024) {
      setFile(null);
      setError(!next.size ? "This file is empty." : `The selected file must be ${detail.limit} or smaller.`);
      return;
    }
    if (kind === "svg-to-image" && next.size > 25 * 1024 * 1024) {
      setFile(null);
      setError("SVG files must be 25 MB or smaller.");
      return;
    }
    setFile(next);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  }

  async function convert() {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setOutput(null);
    setProgress("Preparing conversion...");
    try {
      const input = await file.arrayBuffer();
      let blob: Blob;
      let extension = detail.suffix;
      if (kind === "image-to-svg") {
        setProgress("Embedding image data in SVG...");
        blob = await imageToSvg(file);
      } else if (kind === "svg-to-image") {
        setProgress("Rendering SVG image...");
        blob = await rasterizeSvg(await file.text(), format, 0.92);
        extension = format === "image/jpeg" ? "jpg" : format === "image/webp" ? "webp" : "png";
      } else if (kind === "pdf-to-powerpoint") {
        const bytes = await pdfToPowerPoint(input, setProgress);
        blob = new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
      } else if (kind === "powerpoint-to-pdf") {
        const bytes = await renderPowerPointToPdf(input, setProgress);
        blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      } else if (kind === "pdf-to-excel") {
        const bytes = await pdfToExcel(input, setProgress);
        blob = new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      } else {
        const bytes = await excelToPdf(input, setProgress);
        blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      }
      const name = `${safeBaseName(file.name)}.${extension}`;
      setOutput({ url: URL.createObjectURL(blob), name, size: blob.size });
      setProgress("Conversion complete");
    } catch (failure) {
      console.error(`${detail.title} conversion failed:`, failure);
      setError("We couldn't convert this file. Check that it's a supported, uncorrupted file and try again.");
      setProgress("");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <ToolShell title={detail.title} description={detail.description}>
      <div className="merge-tool conversion-tool">
        <div className={`upload-area conversion-upload-area ${dragging ? "upload-area-active" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={onDrop}>
          <input ref={inputRef} className="visually-hidden" type="file" accept={detail.accept} onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} disabled={busy} />
          {!file ? <>
            <div className="upload-icon"><FileUp size={25} /></div>
            <h2>Choose a {detail.inputName}</h2>
            <p>Select a file or drag it into this area.</p>
            <button type="button" className="primary-button" onClick={() => inputRef.current?.click()} disabled={busy}><Upload size={18} />Select {detail.inputName}</button>
            <span className="upload-note">Maximum {detail.limit} · Processed on your device</span>
          </> : <div className="conversion-selected-file">
            <div className="conversion-selected-preview">
              {sourceUrl && (kind === "image-to-svg" || kind === "svg-to-image") ? <img src={sourceUrl} alt={`Preview of ${file.name}`} /> : sourceUrl && isPdf(kind) ? <iframe className="conversion-preview-pdf" src={`${sourceUrl}#toolbar=0&navpanes=0`} title={`PDF preview of ${file.name}`} /> : <div className="conversion-selected-summary"><FileOutput size={27} /><strong>{detail.inputName}</strong></div>}
            </div>
            <h2>{file.name}</h2>
            <p>{(file.size / 1024).toFixed(1)} KB</p>
            <div className="conversion-selected-actions">
              <button type="button" className="primary-button" onClick={() => inputRef.current?.click()} disabled={busy}><Upload size={17} />Replace file</button>
              <button type="button" className="text-button" onClick={() => chooseFile(undefined)} disabled={busy}>Remove file</button>
            </div>
          </div>}
        </div>

        {kind === "svg-to-image" && <div className="download-name-field conversion-format-field">
          <label className="field-label" htmlFor="svg-output-format">Output image format</label>
        <select id="svg-output-format" className="field" value={format} onChange={(event) => { setFormat(event.target.value as typeof format); setOutput(null); }} disabled={busy}>
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>}

        <button type="button" className="primary-button merge-button" onClick={convert} disabled={!file || busy}>
          {busy ? <><LoaderCircle size={18} className="animate-spin" /> Converting...</> : <><FileOutput size={18} /> {detail.button}</>}
        </button>
        {progress && <div className="tool-status" role="status" aria-live="polite">{busy ? <LoaderCircle size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}<span>{progress}</span></div>}
        {error && <div className="tool-error" role="alert">The file could not be converted. Check that it is valid and try again.</div>}
        {output && <div className="compress-result" role="status">
          <div><h2>Your converted file is ready</h2><p>{output.name} · {(output.size / 1024).toFixed(1)} KB</p></div>
          <a className="primary-button" href={output.url} download={output.name}><Download size={18} /> Download file</a>
        </div>}
        <div className="privacy-note"><FileOutput size={17} /><p>Conversion runs locally in your browser. Files are not uploaded to Toolio.</p></div>
      </div>
    </ToolShell>
    <ToolHowToFaq {...guide} title={detail.title} />
  </>;
}
