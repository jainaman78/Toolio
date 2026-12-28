import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Image Resizer",
  description: "Resize an image to exact width and height in pixels, then download the new PNG.",
  path: "/tools/image-resizer",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
