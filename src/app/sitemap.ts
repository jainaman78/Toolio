
import type { MetadataRoute } from "next";

const BASE_URL = "https://www.toolie.online";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/tools/merge-pdf",
    "/tools/image-compressor",
    "/tools/image-resizer",
    "/tools/qr-generator",
    "/tools/word-counter",
    "/tools/text-case-converter",
    "/tools/password-generator",
    "/tools/percentage-calculator",
  ];

  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.8,
  }));
}
