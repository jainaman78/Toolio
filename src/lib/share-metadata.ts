import type { Metadata } from "next";

type ToolShareMetadata = {
  title: string;
  description: string;
  path: string;
};

export function createToolMetadata({
  title,
  description,
  path,
}: ToolShareMetadata): Metadata {
  const shareTitle = `${title} | Toolio`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: shareTitle,
      description,
      url: path,
      siteName: "Toolio",
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: shareTitle,
      description,
    },
  };
}
