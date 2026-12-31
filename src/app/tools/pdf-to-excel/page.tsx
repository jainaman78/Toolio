import ConversionTool from "@/components/ConversionTool";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata = createToolMetadata({
  title: "PDF to Excel",
  description: "Extract selectable text from PDF pages into an XLSX workbook with a worksheet for each page.",
  path: "/tools/pdf-to-excel",
});

export default function PdfToExcelPage() {
  return <ConversionTool kind="pdf-to-excel" />;
}
