import ConversionTool from "@/components/ConversionTool";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata = createToolMetadata({
  title: "PowerPoint to PDF",
  description: "Convert text and pictures from a PPTX presentation into PDF pages in your browser.",
  path: "/tools/powerpoint-to-pdf",
});

export default function PowerPointToPdfPage() {
  return <ConversionTool kind="powerpoint-to-pdf" />;
}
