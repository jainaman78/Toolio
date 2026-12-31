import JSZip from "jszip";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";

const A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main";
const R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
type ProgressReporter = (message: string) => void;
type Sheet = { name: string; rows: Map<number, Map<number, string>> };
type SlideTransform = { x: number; y: number; width: number; height: number };

function xmlEscape(value: string) {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[<>&"']/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
    "'": "&apos;",
  })[character]!);
}

function xmlDocument(source: string, label: string) {
  const document = new DOMParser().parseFromString(source, "application/xml");
  if (document.querySelector("parsererror")) throw new Error(`The ${label} file contains invalid XML.`);
  return document;
}

function normalizeZipPath(base: string, target: string) {
  const pieces = (target.startsWith("/") ? target.slice(1) : `${base}/${target}`).split("/");
  const normalized: string[] = [];
  for (const piece of pieces) {
    if (!piece || piece === ".") continue;
    if (piece === "..") normalized.pop();
    else normalized.push(piece);
  }
  return normalized.join("/");
}

function columnName(index: number) {
  let value = index + 1;
  let output = "";
  while (value > 0) {
    value -= 1;
    output = String.fromCharCode(65 + value % 26) + output;
    value = Math.floor(value / 26);
  }
  return output;
}

function columnIndex(reference: string) {
  const letters = reference.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "A";
  let value = 0;
  for (const letter of letters) value = value * 26 + letter.charCodeAt(0) - 64;
  return value - 1;
}

export async function rasterizeSvg(source: string, format: "image/png" | "image/jpeg" | "image/webp", quality: number) {
  const document = xmlDocument(source, "SVG");
  const root = document.documentElement;
  if (root.localName.toLowerCase() !== "svg") throw new Error("Choose a valid SVG image.");
  if (!root.namespaceURI) root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const viewBox = (root.getAttribute("viewBox") ?? root.getAttribute("viewbox") ?? "").trim().split(/[\s,]+/).map(Number);
  const fallbackWidth = viewBox.length === 4 && viewBox[2] > 0 ? viewBox[2] : 1200;
  const fallbackHeight = viewBox.length === 4 && viewBox[3] > 0 ? viewBox[3] : 800;
  if (!root.getAttribute("width") || root.getAttribute("width")?.includes("%")) root.setAttribute("width", String(fallbackWidth));
  if (!root.getAttribute("height") || root.getAttribute("height")?.includes("%")) root.setAttribute("height", String(fallbackHeight));

  const elements = [root, ...Array.from(root.getElementsByTagName("*"))];
  for (const element of elements) {
    if (["script", "foreignObject"].includes(element.localName)) {
      element.remove();
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      const externalHref = (name === "href" || name.endsWith(":href")) && !value.startsWith("#") && !/^data:image\//i.test(value);
      const externalCss = /url\s*\(\s*["']?(?:https?:|file:|\/\/)/i.test(value);
      if (name.startsWith("on") || externalHref || externalCss) element.removeAttribute(attribute.name);
    }
    if (element.localName === "style") {
      element.textContent = (element.textContent ?? "").replace(/@import[^;]*;?/gi, "").replace(/url\s*\([^)]*(?:https?:|file:|\/\/)[^)]*\)/gi, "none");
    }
  }
  const safeSource = new XMLSerializer().serializeToString(document);
  const blob = new Blob([safeSource], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth || 1200;
    const height = image.naturalHeight || 800;
    if (width * height > 64_000_000) throw new Error("This SVG is too large to render in the browser.");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable in this browser.");
    if (format === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);
    const result = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((output) => output ? resolve(output) : reject(new Error("The image could not be encoded.")), format, quality);
    });
    if (result.type && result.type !== format) throw new Error(`${format.split("/")[1].toUpperCase()} encoding is not supported in this browser.`);
    canvas.width = 1;
    canvas.height = 1;
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function openPdf(input: ArrayBuffer) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs.getDocument({ data: new Uint8Array(input) }).promise;
}

async function renderPdfPage(page: Awaited<ReturnType<Awaited<ReturnType<typeof openPdf>>["getPage"]>>, maxDimension = 1800) {
  const viewportAtOne = page.getViewport({ scale: 1 });
  const scale = Math.min(1.65, maxDimension / Math.max(viewportAtOne.width, viewportAtOne.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("A PDF page could not be rendered.")), "image/png");
  });
  canvas.width = 1;
  canvas.height = 1;
  return { blob, width: viewport.width, height: viewport.height };
}

function pptxSlideXml(slideWidth: number, slideHeight: number, imageWidth: number, imageHeight: number, imageX: number, imageY: number) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:pic><p:nvPicPr><p:cNvPr id="2" name="PDF page"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${imageX}" y="${imageY}"/><a:ext cx="${imageWidth}" cy="${imageHeight}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

function pptxSlideLayoutXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
}

function pptxSlideMasterXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`;
}

function pptxThemeXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="${A_NS}" name="Toolio"><a:themeElements><a:clrScheme name="Toolio"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="20231F"/></a:dk2><a:lt2><a:srgbClr val="F7F6F2"/></a:lt2><a:accent1><a:srgbClr val="E65E36"/></a:accent1><a:accent2><a:srgbClr val="6E9F41"/></a:accent2><a:accent3><a:srgbClr val="4E73B5"/></a:accent3><a:accent4><a:srgbClr val="348978"/></a:accent4><a:accent5><a:srgbClr val="7756AA"/></a:accent5><a:accent6><a:srgbClr val="A97515"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Toolio"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Toolio"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:lumMod val="95000"/><a:satMod val="105000"/></a:schemeClr></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:lumMod val="90000"/><a:satMod val="110000"/></a:schemeClr></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:lumMod val="95000"/><a:satMod val="105000"/></a:schemeClr></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:lumMod val="90000"/><a:satMod val="110000"/></a:schemeClr></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

export async function pdfToPowerPoint(input: ArrayBuffer, report: ProgressReporter) {
  const pdf = await openPdf(input);
  if (pdf.numPages > 80) throw new Error("PowerPoint export is limited to 80 PDF pages per conversion.");
  const zip = new JSZip();
  const slideWidth = 12192000;
  const slideHeight = 6858000;
  const slideAspect = slideWidth / slideHeight;
  const slideRelationships: string[] = [];
  const slideOverrides: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    report(`Rendering PDF page ${pageNumber} of ${pdf.numPages}...`);
    const page = await pdf.getPage(pageNumber);
    const rendered = await renderPdfPage(page);
    const imageName = `page${pageNumber}.png`;
    zip.file(`ppt/media/${imageName}`, new Uint8Array(await rendered.blob.arrayBuffer()));
    const pageAspect = rendered.width / rendered.height;
    const imageWidth = Math.round(pageAspect > slideAspect ? slideWidth : slideHeight * pageAspect);
    const imageHeight = Math.round(pageAspect > slideAspect ? slideWidth / pageAspect : slideHeight);
    const imageX = Math.round((slideWidth - imageWidth) / 2);
    const imageY = Math.round((slideHeight - imageHeight) / 2);
    zip.file(`ppt/slides/slide${pageNumber}.xml`, pptxSlideXml(slideWidth, slideHeight, imageWidth, imageHeight, imageX, imageY));
    zip.file(`ppt/slides/_rels/slide${pageNumber}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${imageName}"/></Relationships>`);
    slideRelationships.push(`<Relationship Id="rId${pageNumber + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${pageNumber}.xml"/>`);
    slideOverrides.push(`<Override PartName="/ppt/slides/slide${pageNumber}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
    page.cleanup();
  }

  const slideIds = Array.from({ length: pdf.numPages }, (_, index) => `<p:sldId id="${256 + index}" r:id="rId${index + 2}"/>`).join("");
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slideOverrides.join("")}</Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
  zip.file("ppt/presentation.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slideIds}</p:sldIdLst><p:sldSz cx="${slideWidth}" cy="${slideHeight}" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>`);
  zip.file("ppt/_rels/presentation.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>${slideRelationships.join("")}</Relationships>`);
  zip.file("ppt/slideMasters/slideMaster1.xml", pptxSlideMasterXml());
  zip.file("ppt/slideMasters/_rels/slideMaster1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`);
  zip.file("ppt/slideLayouts/slideLayout1.xml", pptxSlideLayoutXml());
  zip.file("ppt/slideLayouts/_rels/slideLayout1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`);
  zip.file("ppt/theme/theme1.xml", pptxThemeXml());

  report("Packaging the PowerPoint file...");
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 5 } });
}

function slideTransform(element: Element, slideWidth: number, slideHeight: number, pageWidth: number, pageHeight: number): SlideTransform | null {
  const transforms = element.getElementsByTagNameNS(A_NS, "xfrm");
  const transform = transforms[0];
  if (!transform) return null;
  const offset = transform.getElementsByTagNameNS(A_NS, "off")[0];
  const extent = transform.getElementsByTagNameNS(A_NS, "ext")[0];
  if (!offset || !extent) return null;
  return {
    x: (Number(offset.getAttribute("x")) / slideWidth) * pageWidth,
    y: (Number(offset.getAttribute("y")) / slideHeight) * pageHeight,
    width: (Number(extent.getAttribute("cx")) / slideWidth) * pageWidth,
    height: (Number(extent.getAttribute("cy")) / slideHeight) * pageHeight,
  };
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.replace(/[^\x20-\x7e\u00a0-\u00ff]/g, "?").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

function pptxShapeLines(shape: Element) {
  const paragraphs = Array.from(shape.getElementsByTagNameNS(A_NS, "p"));
  return paragraphs.map((paragraph) => Array.from(paragraph.getElementsByTagNameNS(A_NS, "t")).map((node) => node.textContent ?? "").join("")).filter(Boolean);
}

function pptxShapeFontSize(shape: Element) {
  const properties = shape.getElementsByTagNameNS(A_NS, "rPr")[0] ?? shape.getElementsByTagNameNS(A_NS, "defRPr")[0];
  const size = Number(properties?.getAttribute("sz") ?? "1800") / 100;
  return Math.max(7, Math.min(48, Number.isFinite(size) ? size : 18));
}

function drawShapeText(page: PDFPage, shape: Element, slideWidth: number, slideHeight: number, pageWidth: number, pageHeight: number, font: PDFFont) {
  const lines = pptxShapeLines(shape);
  if (!lines.length) return;
  const transform = slideTransform(shape, slideWidth, slideHeight, pageWidth, pageHeight);
  const box = transform ?? { x: 36, y: 48, width: pageWidth - 72, height: 80 };
  const fontSize = pptxShapeFontSize(shape);
  const wrapped = lines.flatMap((line) => wrapText(line, font, fontSize, Math.max(20, box.width - 8)));
  const lineHeight = fontSize * 1.25;
  wrapped.forEach((line, index) => {
    const top = box.y + 5 + index * lineHeight;
    if (top < pageHeight && top + fontSize < pageHeight) {
      page.drawText(line, { x: box.x + 4, y: pageHeight - top - fontSize, size: fontSize, font, color: rgb(0.12, 0.14, 0.12), maxWidth: Math.max(20, box.width - 8) });
    }
  });
}

async function zipImageToPng(bytes: Uint8Array, contentType: string) {
  if (contentType === "image/png") return bytes;
  if (contentType === "image/jpeg" || contentType === "image/jpg") return bytes;
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: contentType }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable in this browser.");
    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("A slide image could not be decoded.")), "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function powerPointToPdf(input: ArrayBuffer, report: ProgressReporter) {
  const zip = await JSZip.loadAsync(input);
  const presentationEntry = zip.file("ppt/presentation.xml");
  const presentationRelsEntry = zip.file("ppt/_rels/presentation.xml.rels");
  if (!presentationEntry || !presentationRelsEntry) throw new Error("Choose a valid .pptx presentation file.");
  const presentation = xmlDocument(await presentationEntry.async("string"), "PowerPoint");
  const relationships = xmlDocument(await presentationRelsEntry.async("string"), "PowerPoint relationships");
  const relationshipById = new Map(Array.from(relationships.getElementsByTagNameNS(REL_NS, "Relationship")).map((relation) => [relation.getAttribute("Id") ?? "", relation.getAttribute("Target") ?? ""]));
  const slideIds = Array.from(presentation.getElementsByTagNameNS(P_NS, "sldId"));
  if (!slideIds.length) throw new Error("This presentation does not contain any slides.");
  if (slideIds.length > 100) throw new Error("PDF export is limited to 100 presentation slides.");
  const slideSize = presentation.getElementsByTagNameNS(P_NS, "sldSz")[0];
  const slideWidth = Number(slideSize?.getAttribute("cx") ?? 9144000);
  const slideHeight = Number(slideSize?.getAttribute("cy") ?? 5143500);
  const pageWidth = 960;
  const pageHeight = pageWidth * slideHeight / slideWidth;
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const imageCache = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();

  for (let index = 0; index < slideIds.length; index += 1) {
    report(`Reading slide ${index + 1} of ${slideIds.length}...`);
    const relationId = slideIds[index].getAttributeNS(R_NS, "id") ?? "";
    const slideTarget = relationshipById.get(relationId);
    if (!slideTarget) continue;
    const slidePath = normalizeZipPath("ppt", slideTarget);
    const slideEntry = zip.file(slidePath);
    if (!slideEntry) continue;
    const slide = xmlDocument(await slideEntry.async("string"), "slide");
    const slideRelsPath = normalizeZipPath("ppt/slides", `_rels/${slidePath.split("/").pop()}.rels`);
    const slideRelsEntry = zip.file(slideRelsPath);
    const slideRelations = slideRelsEntry ? xmlDocument(await slideRelsEntry.async("string"), "slide relationships") : null;
    const imageRelationMap = new Map<string, string>();
    for (const relation of Array.from(slideRelations?.getElementsByTagNameNS(REL_NS, "Relationship") ?? [])) {
      imageRelationMap.set(relation.getAttribute("Id") ?? "", relation.getAttribute("Target") ?? "");
    }

    const page = pdf.addPage([pageWidth, pageHeight]);
    page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: rgb(1, 1, 1) });
    for (const picture of Array.from(slide.getElementsByTagNameNS(P_NS, "pic"))) {
      const blip = picture.getElementsByTagNameNS(A_NS, "blip")[0];
      const imageId = blip?.getAttributeNS(R_NS, "embed") ?? "";
      const imageTarget = imageRelationMap.get(imageId);
      if (!imageTarget) continue;
      const imagePath = normalizeZipPath(`ppt/slides`, imageTarget);
      const imageEntry = zip.file(imagePath);
      if (!imageEntry) continue;
      let image = imageCache.get(imagePath);
      if (!image) {
        const imageBytes = await imageEntry.async("uint8array");
        const extension = imagePath.split(".").pop()?.toLowerCase() ?? "";
        if (extension === "png") image = await pdf.embedPng(imageBytes);
        else if (extension === "jpg" || extension === "jpeg") image = await pdf.embedJpg(imageBytes);
        else {
          const contentType = extension === "svg" ? "image/svg+xml" : `image/${extension}`;
          const png = await zipImageToPng(imageBytes, contentType);
          image = await pdf.embedPng(png);
        }
        imageCache.set(imagePath, image);
      }
      const transform = slideTransform(picture, slideWidth, slideHeight, pageWidth, pageHeight);
      const box = transform ?? { x: 0, y: 0, width: pageWidth, height: pageHeight };
      page.drawImage(image, { x: box.x, y: pageHeight - box.y - box.height, width: box.width, height: box.height });
    }

    for (const shape of Array.from(slide.getElementsByTagNameNS(P_NS, "sp"))) {
      const textBody = shape.getElementsByTagNameNS(P_NS, "txBody")[0];
      if (textBody) drawShapeText(page, shape, slideWidth, slideHeight, pageWidth, pageHeight, regular);
    }
    for (const graphicFrame of Array.from(slide.getElementsByTagNameNS(P_NS, "graphicFrame"))) {
      const text = Array.from(graphicFrame.getElementsByTagNameNS(A_NS, "t")).map((node) => node.textContent ?? "").filter(Boolean).join("  |  ");
      if (text) {
        const transform = slideTransform(graphicFrame, slideWidth, slideHeight, pageWidth, pageHeight);
        const box = transform ?? { x: 36, y: 48, width: pageWidth - 72, height: 100 };
        const lines = wrapText(text, regular, 10, Math.max(30, box.width - 8));
        lines.forEach((line, lineIndex) => page.drawText(line, { x: box.x + 4, y: pageHeight - box.y - 14 - lineIndex * 13, size: 10, font: regular, color: rgb(0.12, 0.14, 0.12) }));
      }
    }
  }

  report("Preparing the PDF...");
  return pdf.save({ useObjectStreams: true });
}

function bucketPdfText(items: Array<{ text: string; x: number; y: number }>) {
  const rows: Array<{ y: number; cells: Array<{ x: number; text: string }> }> = [];
  for (const item of items) {
    let row = rows.find((candidate) => Math.abs(candidate.y - item.y) < 5);
    if (!row) {
      row = { y: item.y, cells: [] };
      rows.push(row);
    }
    row.cells.push({ x: item.x, text: item.text });
  }
  rows.sort((left, right) => right.y - left.y);
  return rows.map((row) => {
    row.cells.sort((left, right) => left.x - right.x);
    const cells: string[] = [];
    let lastColumn = -1;
    for (const item of row.cells) {
      let column = Math.max(0, Math.round(item.x / 50));
      if (column <= lastColumn) column = lastColumn + 1;
      cells[column] = `${cells[column] ?? ""}${cells[column] ? " " : ""}${item.text}`;
      lastColumn = column;
    }
    return cells;
  });
}

export async function pdfToExcel(input: ArrayBuffer, report: ProgressReporter) {
  const pdf = await openPdf(input);
  if (pdf.numPages > 100) throw new Error("Excel export is limited to 100 PDF pages per conversion.");
  const sheets: string[] = [];
  const sheetRelations: string[] = [];
  const overrides: string[] = [];
  const worksheetXmls: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    report(`Extracting text from PDF page ${pageNumber} of ${pdf.numPages}...`);
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const items: Array<{ text: string; x: number; y: number }> = [];
    for (const item of content.items) {
      if ("str" in item && "transform" in item && item.str.trim()) {
        items.push({ text: item.str.trim(), x: item.transform[4], y: item.transform[5] });
      }
    }
    const rows = bucketPdfText(items);
    const rowXml = rows.map((row, rowIndex) => {
      const cells = row.map((value, colIndex) => value === undefined ? "" : `<c r="${columnName(colIndex)}${rowIndex + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    }).join("");
    const sheetName = `Page ${pageNumber}`;
    sheets.push(`<sheet name="${sheetName}" sheetId="${pageNumber}" r:id="rId${pageNumber}"/>`);
    sheetRelations.push(`<Relationship Id="rId${pageNumber}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${pageNumber}.xml"/>`);
    overrides.push(`<Override PartName="/xl/worksheets/sheet${pageNumber}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    worksheetXmls.push(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXml}</sheetData></worksheet>`);
  }

  const output = new JSZip();
  output.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides.join("")}</Types>`);
  output.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  output.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R_NS}"><sheets>${sheets.join("")}</sheets></workbook>`);
  output.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}">${sheetRelations.join("")}</Relationships>`);
  worksheetXmls.forEach((xml, index) => output.file(`xl/worksheets/sheet${index + 1}.xml`, xml));
  return output.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

async function readXlsx(input: ArrayBuffer): Promise<Sheet[]> {
  const zip = await JSZip.loadAsync(input);
  const workbookEntry = zip.file("xl/workbook.xml");
  const relsEntry = zip.file("xl/_rels/workbook.xml.rels");
  if (!workbookEntry || !relsEntry) throw new Error("Choose a valid .xlsx workbook.");
  const workbook = xmlDocument(await workbookEntry.async("string"), "Excel workbook");
  const rels = xmlDocument(await relsEntry.async("string"), "Excel workbook relationships");
  const relMap = new Map(Array.from(rels.getElementsByTagNameNS(REL_NS, "Relationship")).map((relation) => [relation.getAttribute("Id") ?? "", relation.getAttribute("Target") ?? ""]));
  const sharedEntry = zip.file("xl/sharedStrings.xml");
  const sharedStrings = sharedEntry ? Array.from(xmlDocument(await sharedEntry.async("string"), "Excel shared strings").getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "si")).map((entry) => Array.from(entry.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "t")).map((node) => node.textContent ?? "").join("")) : [];
  const sheetElements = Array.from(workbook.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "sheet"));
  const sheets: Sheet[] = [];
  for (const sheetElement of sheetElements) {
    const relId = sheetElement.getAttributeNS(R_NS, "id") ?? "";
    const target = relMap.get(relId);
    if (!target) continue;
    const path = normalizeZipPath("xl", target);
    const entry = zip.file(path);
    if (!entry) continue;
    const document = xmlDocument(await entry.async("string"), "worksheet");
    const rows = new Map<number, Map<number, string>>();
    for (const row of Array.from(document.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "row"))) {
      const rowNumber = Number(row.getAttribute("r") ?? "1") - 1;
      const values = new Map<number, string>();
      for (const cell of Array.from(row.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "c"))) {
        const col = columnIndex(cell.getAttribute("r") ?? "A1");
        const type = cell.getAttribute("t");
        let value = "";
        if (type === "inlineStr") value = Array.from(cell.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "t")).map((node) => node.textContent ?? "").join("");
        else {
          const raw = cell.getElementsByTagNameNS("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "v")[0]?.textContent ?? "";
          value = type === "s" ? sharedStrings[Number(raw)] ?? "" : raw;
        }
        if (value) values.set(col, value);
      }
      if (values.size) rows.set(rowNumber, values);
    }
    sheets.push({ name: sheetElement.getAttribute("name") ?? `Sheet ${sheets.length + 1}`, rows });
  }
  if (!sheets.length) throw new Error("The workbook does not contain readable sheets.");
  return sheets;
}

function drawPdfTablePage(page: PDFPage, sheet: Sheet, firstRow: number, lastRow: number, firstColumn: number, lastColumn: number, font: PDFFont) {
  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();
  const margin = 28;
  const rowHeight = 22;
  const columnCount = Math.max(1, lastColumn - firstColumn);
  const columnWidth = (pageWidth - margin * 2) / columnCount;
  const top = pageHeight - 58;
  const columnLabel = columnCount < lastColumn ? ` · columns ${columnName(firstColumn)}–${columnName(lastColumn - 1)}` : "";
  page.drawText(`${sheet.name}${columnLabel}`, { x: margin, y: pageHeight - 32, size: 14, font, color: rgb(0.12, 0.14, 0.12) });
  for (let rowIndex = firstRow; rowIndex <= lastRow; rowIndex += 1) {
    const row = sheet.rows.get(rowIndex) ?? new Map<number, string>();
    const y = top - (rowIndex - firstRow + 1) * rowHeight;
    page.drawRectangle({ x: margin, y, width: pageWidth - margin * 2, height: rowHeight, borderColor: rgb(0.82, 0.83, 0.81), borderWidth: 0.45, color: rowIndex === firstRow ? rgb(0.94, 0.95, 0.93) : rgb(1, 1, 1) });
    for (let column = 0; column < columnCount; column += 1) {
      const x = margin + column * columnWidth;
      if (column > 0) page.drawLine({ start: { x, y }, end: { x, y: y + rowHeight }, thickness: 0.45, color: rgb(0.82, 0.83, 0.81) });
      const content = (row.get(firstColumn + column) ?? "").replace(/[^\x20-\x7e\u00a0-\u00ff]/g, "?");
      if (content) {
        let shown = content;
        while (shown.length > 1 && font.widthOfTextAtSize(shown, 8) > columnWidth - 8) shown = `${shown.slice(0, -2)}…`;
        page.drawText(shown, { x: x + 4, y: y + 7, size: 8, font, color: rgb(0.16, 0.17, 0.16), maxWidth: columnWidth - 8 });
      }
    }
  }
}

export async function excelToPdf(input: ArrayBuffer, report: ProgressReporter) {
  const sheets = await readXlsx(input);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const rowsPerPage = 30;
  for (const sheet of sheets) {
    const rowNumbers = Array.from(sheet.rows.keys()).sort((a, b) => a - b);
    const lastRow = rowNumbers.at(-1) ?? 0;
    const maxColumns = Math.max(1, ...Array.from(sheet.rows.values()).map((row) => Math.max(0, ...row.keys()) + 1));
    const columnsPerPage = Math.min(8, maxColumns);
    for (let columnStart = 0; columnStart < maxColumns; columnStart += columnsPerPage) {
      for (let rowStart = 0; rowStart <= lastRow; rowStart += rowsPerPage) {
        report(`Formatting ${sheet.name}...`);
        const page = pdf.addPage([792, 612]);
        drawPdfTablePage(page, sheet, rowStart, Math.min(lastRow, rowStart + rowsPerPage - 1), columnStart, Math.min(maxColumns, columnStart + columnsPerPage), font);
      }
    }
  }
  report("Preparing the PDF...");
  return pdf.save({ useObjectStreams: true });
}
