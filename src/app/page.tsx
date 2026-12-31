
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Calculator,
  CaseSensitive,
  Expand,
  FileImage,
  FileOutput,
  FileSpreadsheet,
  FileSignature,
  Files,
  Image,
  Images,
  KeyRound,
  LockKeyhole,
  Minimize2,
  Presentation,
  QrCode,
  Scissors,
  Search,
  TextCursorInput,
  UnlockKeyhole,
} from "lucide-react";

const tools = [
  {
    name: "Merge PDF",
    desc: "Combine multiple PDF files into one document.",
    category: "PDF",
    href: "/tools/merge-pdf",
    icon: Files,
    tone: "coral",
  },
  {
    name: "Split PDF",
    desc: "Split a PDF into separate files or extract selected pages.",
    category: "PDF",
    href: "/tools/split-pdf",
    icon: Scissors,
    tone: "coral",
  },
  {
    name: "Compress PDF",
    desc: "Reduce PDF file size with adjustable image quality and page rotation.",
    category: "PDF",
    href: "/tools/compress-pdf",
    icon: Minimize2,
    tone: "green",
  },
  {
    name: "Image Compressor",
    desc: "Reduce image file size and download a lighter copy.",
    category: "Image",
    href: "/tools/image-compressor",
    icon: Image,
    tone: "green",
  },
  {
    name: "Image Resizer",
    desc: "Resize an image to exact pixel dimensions.",
    category: "Image",
    href: "/tools/image-resizer",
    icon: Expand,
    tone: "blue",
  },
  {
    name: "JPG to PNG",
    desc: "Convert JPG and JPEG images to PNG with a preview.",
    category: "Image",
    href: "/tools/jpg-to-png",
    icon: FileImage,
    tone: "teal",
  },
  {
    name: "Image to SVG",
    desc: "Package a raster image inside an SVG file.",
    category: "Converter",
    href: "/tools/image-to-svg",
    icon: FileImage,
    tone: "purple",
  },
  {
    name: "SVG to Image",
    desc: "Render SVG artwork as a PNG, JPEG or WebP image.",
    category: "Converter",
    href: "/tools/svg-to-image",
    icon: Images,
    tone: "teal",
  },
  {
    name: "PDF to PowerPoint",
    desc: "Turn PDF pages into image-backed PowerPoint slides.",
    category: "Converter",
    href: "/tools/pdf-to-powerpoint",
    icon: Presentation,
    tone: "coral",
  },
  {
    name: "PowerPoint to PDF",
    desc: "Convert text and pictures in a PPTX deck to PDF pages.",
    category: "Converter",
    href: "/tools/powerpoint-to-pdf",
    icon: FileOutput,
    tone: "coral",
  },
  {
    name: "PDF to Excel",
    desc: "Extract selectable PDF text into an Excel workbook.",
    category: "Converter",
    href: "/tools/pdf-to-excel",
    icon: FileSpreadsheet,
    tone: "green",
  },
  {
    name: "Excel to PDF",
    desc: "Create printable PDF tables from XLSX workbook values.",
    category: "Converter",
    href: "/tools/excel-to-pdf",
    icon: FileOutput,
    tone: "green",
  },
  {
    name: "Unlock PDF",
    desc: "Remove PDF password encryption when you know its password.",
    category: "PDF Security",
    href: "/tools/unlock-pdf",
    icon: UnlockKeyhole,
    tone: "green",
  },
  {
    name: "Protect PDF",
    desc: "Encrypt a PDF with an opening password using AES-256.",
    category: "PDF Security",
    href: "/tools/protect-pdf",
    icon: LockKeyhole,
    tone: "coral",
  },
  {
    name: "Sign PDF",
    desc: "Draw a visible signature and add it to selected PDF pages.",
    category: "PDF Security",
    href: "/tools/sign-pdf",
    icon: FileSignature,
    tone: "purple",
  },
  {
    name: "QR Code Generator",
    desc: "Create a QR code from a link or plain text.",
    category: "Generator",
    href: "/tools/qr-generator",
    icon: QrCode,
    tone: "blue",
  },
  {
    name: "Word Counter",
    desc: "Count words, characters, sentences and reading time.",
    category: "Text",
    href: "/tools/word-counter",
    icon: TextCursorInput,
    tone: "blue",
  },
  {
    name: "Text Case Converter",
    desc: "Switch text between upper, lower, title and sentence case.",
    category: "Text",
    href: "/tools/text-case-converter",
    icon: CaseSensitive,
    tone: "purple",
  },
  {
    name: "Password Generator",
    desc: "Generate a random password with adjustable length.",
    category: "Generator",
    href: "/tools/password-generator",
    icon: KeyRound,
    tone: "amber",
  },
  {
    name: "Percentage Calculator",
    desc: "Calculate a percentage of a number or the percentage change.",
    category: "Calculator",
    href: "/tools/percentage-calculator",
    icon: Calculator,
    tone: "teal",
  },
];

const categories = [
  "All",
  "PDF",
  "PDF Security",
  "Image",
  "Converter",
  "Text",
  "Generator",
  "Calculator",
];

export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const visible = useMemo(
    () =>
      tools.filter(
        (tool) =>
          (category === "All" || tool.category === category) &&
          `${tool.name} ${tool.desc}`
            .toLowerCase()
            .includes(query.toLowerCase())
      ),
    [query, category]
  );

  return (
    <main>
      <section className="container hero">
        <div>
          <h1>
            Small tools.
            <br />
            Less <em>busywork.</em>
          </h1>
        </div>

        <p className="hero-copy">
          Toolio helps you handle everyday file and text tasks in a few steps.
          Choose a tool, add your file or text, and download the result.
        </p>
      </section>

      <section className="container section" id="tools">
        <div className="section-head">
          <div>
            <h2>Find the right tool</h2>
            <p>Practical utilities for everyday work.</p>
          </div>

          <div className="search-wrap">
            <Search size={17} className="search-icon" />

            <input
              aria-label="Search tools"
              placeholder="Search tools..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="category-tabs" aria-label="Filter tools">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`tab ${category === c ? "active" : ""}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="tool-grid">
          {visible.map((tool) => (
            <Link
              className="tool-card"
              href={tool.href}
              key={tool.href}
            >
              <span className={`tool-card-icon tool-card-icon-${tool.tone}`} aria-hidden="true">
                <tool.icon size={29} strokeWidth={1.8} />
              </span>
              <h3>{tool.name}</h3>

              <p>{tool.desc}</p>

              <div className="card-bottom">Open tool →</div>
            </Link>
          ))}
        </div>

        {visible.length === 0 && (
          <p className="muted">
            No tools match that search. Try a different term.
          </p>
        )}
      </section>

      <section className="container" id="how-it-works">
        <div className="callout">
          <div>
            <h2>Made for quick, focused tasks.</h2>
            <p>
              Most included tools process your files directly in your browser.
            </p>
          </div>

          <Link className="button" href="/#tools">
            Browse tools
          </Link>
        </div>
      </section>
    </main>
  );
}
