import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Sign PDF",
  description: "Draw a visible signature and place it on the front page, one page, or every page of a PDF.",
  path: "/tools/sign-pdf",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
