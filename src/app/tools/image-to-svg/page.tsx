import ConversionTool from "@/components/ConversionTool";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata = createToolMetadata({
  title: "Image to SVG",
  description: "Wrap a JPG, PNG, WebP or other image in an SVG file. The original pixels are preserved inside the SVG.",
  path: "/tools/image-to-svg",
});

export default function ImageToSvgPage() {
  return <ConversionTool kind="image-to-svg" />;
}
