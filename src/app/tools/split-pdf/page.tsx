
import type { Metadata } from "next";
import SplitPdfClient from "./SplitPdfClient";

export const metadata: Metadata = {
  title: "Split PDF Online Free - Extract PDF Pages | Toolio",
  description:
    "Split PDF files online for free. Extract selected pages, split PDFs by custom page ranges, or separate every page into individual PDF files.",
  alternates: {
    canonical: "/tools/split-pdf",
  },
  openGraph: {
    title: "Split PDF Online Free | Toolio",
    description:
      "Split PDF documents into separate files, extract pages, and download your PDFs for free.",
    url: "/tools/split-pdf",
    type: "website",
  },
};

export default function SplitPdfPage() {
  return <SplitPdfClient />;
}
