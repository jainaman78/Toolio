import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Text Case Converter",
  description: "Convert text to uppercase, lowercase, title case, or sentence case.",
  path: "/tools/text-case-converter",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
