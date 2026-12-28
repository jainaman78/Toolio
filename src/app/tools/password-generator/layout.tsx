import type { Metadata } from "next";
import type { ReactNode } from "react";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata: Metadata = createToolMetadata({
  title: "Password Generator",
  description: "Generate a random password with adjustable length and optional symbols.",
  path: "/tools/password-generator",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
