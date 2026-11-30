
"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";

type SplitMode = "ranges" | "extract" | "every-page";

type OutputFile = {
  name: string;
  bytes: Uint8Array;
};

function getSafeName(name: string) {
  return name
    .replace(/\.pdf$/i, "")
    .replace(/[<>:"/\\|?*]/g, "_")
    .trim() || "split";
}

function parseRanges(value: string, totalPages: number): number[][] {
  if (!value.trim()) {
    throw new Error("Please enter page ranges.");
  }

  const groups = value.split(",").map((part) => {
    const range = part.trim();
    const match = range.match(/^(\d+)\s*(?:-\s*(\d+))?$/);

    if (!match) {
      throw new Error(`Invalid page range: ${range}`);
    }

    const start = Number(match[1]);
    const end = Number(match[2] || match[1]);

    if (start < 1 || end < start || end > totalPages) {
      throw new Error(
        `Invalid range ${range}. Enter pages between 1 and ${totalPages}.`
      );
    }

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start - 1 + index
    );
  });

  return groups;
}

function parsePages(value: string, totalPages: number): number[] {
  if (!value.trim()) {
    throw new Error("Please select at least one page.");
  }

  const pages = value.split(",").map((part) => {
    const page = Number(part.trim());

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > totalPages
    ) {
      throw new Error(
        `Invalid page number. Enter pages between 1 and ${totalPages}.`
      );
    }

    return page - 1;
  });

  return [...new Set(pages)].sort((a, b) => a - b);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Allow the browser time to begin the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SplitPdfClient() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<SplitMode>("ranges");
  const [ranges, setRanges] = useState("1-3, 4-6");
  const [selectedPages, setSelectedPages] = useState("1, 3, 5");
  const [outputs, setOutputs] = useState<OutputFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    setError("");
    setSuccess("");
    setOutputs([]);
    setFile(null);
    setPageCount(0);

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a valid PDF file.");
      event.target.value = "";
      return;
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      setError("File size cannot exceed 100 MB.");
      event.target.value = "";
      return;
    }

    try {
      const pdf = await PDFDocument.load(
        await selectedFile.arrayBuffer()
      );

      const pages = pdf.getPageCount();

      if (pages === 0) {
        throw new Error("The selected PDF contains no pages.");
      }

      setFile(selectedFile);
      setPageCount(pages);
      setSuccess(`PDF loaded successfully. ${pages} pages found.`);
    } catch {
      setError(
        "Unable to read this PDF. It may be corrupted or password-protected."
      );
      event.target.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (!droppedFile || !inputRef.current) return;

    const transfer = new DataTransfer();
    transfer.items.add(droppedFile);
    inputRef.current.files = transfer.files;

    void handleFileChange({
      target: inputRef.current,
    } as ChangeEvent<HTMLInputElement>);
  }

  async function createPdf(
    originalPdf: PDFDocument,
    pageIndexes: number[],
    outputName: string
  ): Promise<OutputFile> {
    const newPdf = await PDFDocument.create();

    const copiedPages = await newPdf.copyPages(
      originalPdf,
      pageIndexes
    );

    copiedPages.forEach((page) => newPdf.addPage(page));

    return {
      name: outputName,
      bytes: await newPdf.save(),
    };
  }

  async function handleSplit() {
    if (!file) {
      setError("Please upload a PDF file first.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");
    setOutputs([]);

    try {
      const originalPdf = await PDFDocument.load(
        await file.arrayBuffer()
      );

      const baseName = getSafeName(file.name);
      let generatedFiles: OutputFile[] = [];

      if (mode === "ranges") {
        const pageGroups = parseRanges(ranges, pageCount);

        for (let index = 0; index < pageGroups.length; index++) {
          generatedFiles.push(
            await createPdf(
              originalPdf,
              pageGroups[index],
              `${baseName}_part_${index + 1}.pdf`
            )
          );
        }
      } else if (mode === "extract") {
        const pages = parsePages(selectedPages, pageCount);

        generatedFiles = [
          await createPdf(
            originalPdf,
            pages,
            `${baseName}_extracted.pdf`
          ),
        ];
      } else {
        for (let index = 0; index < pageCount; index++) {
          generatedFiles.push(
            await createPdf(
              originalPdf,
              [index],
              `${baseName}_page_${index + 1}.pdf`
            )
          );
        }
      }

      setOutputs(generatedFiles);
      setSuccess(
        `Successfully created ${generatedFiles.length} PDF file(s).`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while splitting the PDF."
      );
    } finally {
      setLoading(false);
    }
  }

  function downloadFile(output: OutputFile) {
    const blob = new Blob([output.bytes as BlobPart], {
      type: "application/pdf",
    });

    downloadBlob(blob, output.name);
  }

  async function downloadAll() {
    if (outputs.length === 0) return;

    try {
      const zip = new JSZip();

      outputs.forEach((output) => {
        zip.file(output.name, output.bytes);
      });

      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      downloadBlob(
        blob,
        `${getSafeName(file?.name || "split")}_files.zip`
      );
    } catch {
      setError("Unable to create ZIP file. Please try again.");
    }
  }

  function resetTool() {
    setFile(null);
    setPageCount(0);
    setOutputs([]);
    setError("");
    setSuccess("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function changeMode(nextMode: SplitMode) {
    setMode(nextMode);
    setOutputs([]);
    setError("");
    setSuccess("");
  }

  return (
    <main className="split-pdf-page">
      <div className="container split-pdf-container">
        <header className="split-pdf-heading">
          <h1>Split PDF</h1>
          <p>
            Split PDF documents into separate files, extract
            specific pages, or divide every page into an
            individual PDF.
          </p>
        </header>

        {!file && (
          <label
            className={`split-upload ${dragging ? "split-upload-active" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="split-hidden-input"
              onChange={handleFileChange}
            />

            <span className="split-upload-icon">PDF</span>

            <h2>Select a PDF file</h2>

            <p>
              Drag and drop your PDF here or click to browse files.
            </p>

            <span className="split-upload-button">
              Select PDF
            </span>

            <span className="split-upload-note">
              PDF files only · Maximum size 100 MB
            </span>
          </label>
        )}

        {file && (
          <section className="split-file-card">
            <div className="split-file-header">
              <div className="split-file-info">
                <span className="split-file-icon">PDF</span>

                <div className="split-file-details">
                  <p className="split-file-name">{file.name}</p>
                  <p className="split-file-meta">
                    {pageCount} pages ·{" "}
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="split-remove-button"
                onClick={resetTool}
              >
                Remove file
              </button>
            </div>
          </section>
        )}

        <input
          ref={file ? undefined : undefined}
          type="file"
          accept=".pdf,application/pdf"
          className="split-hidden-input"
          aria-hidden="true"
          tabIndex={-1}
        />

        {file && (
          <section className="split-options-card">
            <h2>Choose how to split your PDF</h2>

            <p className="split-section-description">
              Select the splitting method that suits your needs.
            </p>

            <div className="split-mode-grid">
              <button
                type="button"
                aria-pressed={mode === "ranges"}
                className={`split-mode-option ${mode === "ranges" ? "active" : ""}`}
                onClick={() => changeMode("ranges")}
              >
                <h3>Split by ranges</h3>
                <p>
                  Create separate PDFs from custom page ranges.
                </p>
              </button>

              <button
                type="button"
                aria-pressed={mode === "extract"}
                className={`split-mode-option ${mode === "extract" ? "active" : ""}`}
                onClick={() => changeMode("extract")}
              >
                <h3>Extract pages</h3>
                <p>
                  Combine selected pages into one PDF.
                </p>
              </button>

              <button
                type="button"
                aria-pressed={mode === "every-page"}
                className={`split-mode-option ${mode === "every-page" ? "active" : ""}`}
                onClick={() => changeMode("every-page")}
              >
                <h3>Split every page</h3>
                <p>
                  Create one PDF for each page.
                </p>
              </button>
            </div>

            {mode === "ranges" && (
              <div className="split-field">
                <label htmlFor="page-ranges">
                  Enter page ranges
                </label>

                <input
                  id="page-ranges"
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  placeholder="Example: 1-3, 4-6, 7-10"
                />

                <p className="split-field-help">
                  Separate ranges with commas. Example: 1-3, 5-8.
                  Pages are counted from 1 to {pageCount}.
                </p>
              </div>
            )}

            {mode === "extract" && (
              <div className="split-field">
                <label htmlFor="selected-pages">
                  Enter pages to extract
                </label>

                <input
                  id="selected-pages"
                  value={selectedPages}
                  onChange={(event) =>
                    setSelectedPages(event.target.value)
                  }
                  placeholder="Example: 1, 3, 5, 8"
                />

                <p className="split-field-help">
                  Enter page numbers separated by commas.
                  Pages are counted from 1 to {pageCount}.
                </p>
              </div>
            )}

            {mode === "every-page" && (
              <div className="split-every-page-note">
                <p>
                  <strong>
                    {pageCount} individual PDF files will be created.
                  </strong>
                </p>
                <p>
                  Each page of your original PDF will become a
                  separate document.
                </p>
              </div>
            )}

            <button
              type="button"
              className="split-primary-button"
              disabled={loading}
              onClick={handleSplit}
            >
              {loading ? "Splitting PDF..." : "Split PDF"}
            </button>
          </section>
        )}

        {error && (
          <div className="split-message error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="split-message success" role="status">
            {success}
          </div>
        )}

        {outputs.length > 0 && (
          <section className="split-results-card">
            <div className="split-results-header">
              <div>
                <h2>Your split PDFs are ready</h2>
                <p className="split-results-description">
                  {outputs.length} PDF file(s) generated.
                </p>
              </div>

              <button
                type="button"
                className="split-download-all"
                onClick={downloadAll}
              >
                Download all ZIP
              </button>
            </div>

            <div className="split-output-list">
              {outputs.map((output) => (
                <div className="split-output-item" key={output.name}>
                  <div className="split-output-details">
                    <span className="split-file-icon">PDF</span>

                    <div>
                      <p className="split-output-name">
                        {output.name}
                      </p>
                      <p className="split-output-size">
                        {(output.bytes.byteLength / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="split-download-button"
                    onClick={() => downloadFile(output)}
                  >
                    Download
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="split-info-section">
          <h2>How to split PDF files</h2>

          <ol className="split-steps">
            <li>Upload the PDF document you want to split.</li>
            <li>
              Choose custom ranges, extracting pages, or splitting
              every page.
            </li>
            <li>Enter the required page numbers or ranges.</li>
            <li>Click Split PDF to create your new documents.</li>
            <li>
              Download individual PDF files or download everything
              in a ZIP.
            </li>
          </ol>
        </section>

        <section className="split-faq">
          <h2>Frequently asked questions</h2>

          <div className="split-faq-list">
            <details className="split-faq-item">
              <summary>Is Toolio's Split PDF tool free?</summary>
              <p>
                Yes. You can split PDF files and extract pages
                without paying.
              </p>
            </details>

            <details className="split-faq-item">
              <summary>Can I extract specific PDF pages?</summary>
              <p>
                Yes. Enter the page numbers you want to extract
                and Toolio will create a separate PDF.
              </p>
            </details>

            <details className="split-faq-item">
              <summary>
                Can I split every PDF page separately?
              </summary>
              <p>
                Yes. Choose Split every page to create an
                individual PDF for each page.
              </p>
            </details>

            <details className="split-faq-item">
              <summary>
                Are my PDF files uploaded to a server?
              </summary>
              <p>
                No. PDF processing happens locally in your
                browser. Your document is not uploaded to
                Toolio's server by this tool.
              </p>
            </details>
          </div>
        </section>
      </div>
    </main>
  );
}
