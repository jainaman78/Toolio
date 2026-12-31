import ConversionTool from "@/components/ConversionTool";
import { createToolMetadata } from "@/lib/share-metadata";

export const metadata = createToolMetadata({
  title: "Excel to PDF",
  description: "Convert cell values from an XLSX workbook into printable PDF tables in your browser.",
  path: "/tools/excel-to-pdf",
});

export default function ExcelToPdfPage() {
  return <ConversionTool kind="excel-to-pdf" />;
}
