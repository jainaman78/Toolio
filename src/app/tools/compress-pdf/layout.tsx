import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Compress PDF",
  description: "Choose a compression level, preview and rotate pages, and download an optimized PDF copy.",
  path: "/tools/compress-pdf",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
