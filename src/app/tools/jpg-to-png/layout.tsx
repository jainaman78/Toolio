import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "JPG to PNG Converter",
  description: "Convert JPG or JPEG images to PNG, preview the result, and download the converted image.",
  path: "/tools/jpg-to-png",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
