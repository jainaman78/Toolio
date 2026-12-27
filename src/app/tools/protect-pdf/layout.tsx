import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Protect PDF",
  description: "Encrypt a PDF with an AES-256 opening password and download the protected copy.",
  path: "/tools/protect-pdf",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
