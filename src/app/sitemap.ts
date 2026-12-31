
import type { MetadataRoute } from "next";

const BASE_URL = "https://www.toolie.online";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/tools/merge-pdf",
    "/tools/split-pdf",
    "/tools/compress-pdf",
    "/tools/image-compressor",
    "/tools/image-resizer",
    "/tools/jpg-to-png",
    "/tools/image-to-svg",
    "/tools/svg-to-image",
    "/tools/pdf-to-powerpoint",
    "/tools/powerpoint-to-pdf",
    "/tools/pdf-to-excel",
    "/tools/excel-to-pdf",
    "/tools/unlock-pdf",
    "/tools/protect-pdf",
    "/tools/sign-pdf",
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
