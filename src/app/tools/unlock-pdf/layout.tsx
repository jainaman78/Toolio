import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Unlock PDF",
  description: "Remove PDF password encryption with the current password and download an unlocked copy.",
  path: "/tools/unlock-pdf",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
