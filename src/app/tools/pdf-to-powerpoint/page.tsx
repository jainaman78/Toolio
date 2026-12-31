import ConversionTool from "@/components/ConversionTool";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata = createToolMetadata({
  title: "PDF to PowerPoint",
  description: "Convert each PDF page into a slide in a new image-backed PowerPoint presentation.",
  path: "/tools/pdf-to-powerpoint",
});

export default function PdfToPowerPointPage() {
  return <ConversionTool kind="pdf-to-powerpoint" />;
}
