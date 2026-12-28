import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Word Counter",
  description: "Count words, characters, and sentences in text as you write or edit.",
  path: "/tools/word-counter",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
