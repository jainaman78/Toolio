import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Image Compressor",
  description: "Compress an image with adjustable output quality and format to reduce its file size.",
  path: "/tools/image-compressor",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
