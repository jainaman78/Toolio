import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Percentage Calculator",
  description: "Calculate a percentage of a number instantly with this online percentage calculator.",
  path: "/tools/percentage-calculator",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
