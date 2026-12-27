import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "QR Code Generator",
  description: "Create and download a QR code from a website link or plain text.",
  path: "/tools/qr-generator",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
