import ConversionTool from "@/components/ConversionTool";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata = createToolMetadata({
  title: "SVG to Image",
  description: "Render SVG files as PNG, JPEG or WebP images in your browser.",
  path: "/tools/svg-to-image",
});

export default function SvgToImagePage() {
  return <ConversionTool kind="svg-to-image" />;
}
