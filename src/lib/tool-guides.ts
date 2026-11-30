export const jpgToPngGuide = {
  title: "JPG to PNG",
  howToTitle: "How to convert JPG to PNG",
  description: "Preview your image, convert it in your browser and save the PNG copy.",
  steps: [
    { title: "Select a JPG image", description: "Choose a JPG or JPEG file from your device. The original appears in the preview." },
    { title: "Convert to PNG", description: "Select Convert to PNG. Toolio reads and converts the image locally in your browser." },
    { title: "Check the preview", description: "Review the converted image and its output file size in the PNG preview." },
    { title: "Download your PNG", description: "Select Download PNG to save the converted copy. Your original JPG stays unchanged." },
  ],
  faqs: [
    { question: "How do I convert a JPG to PNG?", answer: "Select a JPG or JPEG image, choose Convert to PNG, review the preview and download the resulting PNG file." },
    { question: "Will converting JPG to PNG improve image quality?", answer: "No. PNG avoids adding another round of JPEG compression, but it cannot restore detail already lost in the original JPG." },
    { question: "Will the PNG be smaller than the JPG?", answer: "Usually not. PNG files can be larger than JPG files because PNG uses lossless compression." },
    { question: "Does this tool upload my image?", answer: "No. The image is converted in your browser and is not uploaded to Toolio." },
    { question: "Can I convert a PNG or another image format here?", answer: "This tool accepts JPG and JPEG files. Choose the matching conversion tool for other image formats." },
  ],
};

export const compressPdfGuide = {
  title: "Compress PDF",
  howToTitle: "How to compress a PDF",
  description: "Choose a compression level, optionally review and rotate pages, and download the new PDF.",
  steps: [
    { title: "Select a PDF", description: "Choose a PDF up to 100 MB. The tool opens the document locally in your browser." },
    { title: "Choose a compression level", description: "Pick Less Compress for more detail, Recommended Compress for a balance, or Extreme Compress for a smaller output." },
    { title: "Review pages if needed", description: "Open View pages to preview one page at a time. Navigate to a page and rotate it before compressing." },
    { title: "Name and download", description: "Edit the output file name, select Compress PDF, then download the finished file." },
  ],
  faqs: [
    { question: "Which compression level should I choose?", answer: "Recommended Compress is a balanced starting point. Choose Less Compress to preserve more visual detail or Extreme Compress when a smaller file matters most." },
    { question: "Why is the text no longer selectable after compression?", answer: "This tool reduces file size by rendering each PDF page as an image. The result does not retain searchable or selectable text." },
    { question: "Will compression always make my PDF smaller?", answer: "No. Results depend on the source PDF and chosen level. A PDF that is already optimized may stay the same size or become larger." },
    { question: "Can I rotate pages before compressing?", answer: "Yes. Open View pages, navigate to a page, and use Rotate page. The chosen orientation is applied in the compressed PDF." },
    { question: "Are there file or page limits?", answer: "The selected PDF can be up to 100 MB. Large or long documents may take more time and browser memory to process." },
    { question: "Is my PDF uploaded?", answer: "No. The PDF is rendered and compressed locally in your browser." },
  ],
};

export const unlockPdfGuide = {
  title: "Unlock PDF",
  howToTitle: "How to unlock a PDF",
  description: "Use the PDF's current password to create an unlocked copy you can download.",
  steps: [
    { title: "Select the locked PDF", description: "Choose a password-protected PDF from your device or drag it into the file area." },
    { title: "Enter its password", description: "Type the current opening password. Toolio cannot recover or guess a forgotten password." },
    { title: "Unlock the document", description: "Select Unlock PDF. The password is used locally to remove encryption from the copy." },
    { title: "Download the unlocked copy", description: "When processing finishes, download the new PDF. The original file is unchanged." },
  ],
  faqs: [
    { question: "Can I unlock a PDF without its password?", answer: "No. You must know the current PDF password. This tool does not bypass or recover passwords." },
    { question: "Does unlocking change my original file?", answer: "No. Toolio creates a separate unlocked copy and leaves the selected PDF unchanged." },
    { question: "What if the password is correct but unlocking fails?", answer: "Check that the file is a valid PDF and try again. Some PDFs use encryption or features that are not supported by the browser tool." },
    { question: "Is the PDF or password uploaded?", answer: "No. The file and password are processed locally in your browser and are not sent to Toolio." },
    { question: "Can I use this for any PDF?", answer: "Use it only for PDFs you are authorized to access. The file must be no larger than 100 MB." },
  ],
};

export const protectPdfGuide = {
  title: "Protect PDF",
  howToTitle: "How to protect a PDF with a password",
  description: "Set an opening password and download an AES-256 encrypted copy of your PDF.",
  steps: [
    { title: "Select a PDF", description: "Choose a PDF up to 100 MB. If it is already locked, enter its current password first." },
    { title: "Set an opening password", description: "Enter a password of at least 8 characters, then confirm it. Keep it somewhere safe." },
    { title: "Apply protection", description: "Select Protect PDF to encrypt the document with AES-256 in your browser." },
    { title: "Download and share safely", description: "Download the protected PDF and share its opening password separately with intended readers." },
  ],
  faqs: [
    { question: "What kind of protection does this tool apply?", answer: "It encrypts the PDF with AES-256 and requires the password you set to open the document." },
    { question: "How long should my password be?", answer: "Toolio requires at least 8 characters. A longer, unique password is harder to guess; make sure you can share and recover it safely." },
    { question: "What if my PDF already has a password?", answer: "Enter its current password in the optional current-password field. The tool uses it to open the source PDF before applying the new protection." },
    { question: "Can Toolio recover my new password?", answer: "No. The password is not saved or uploaded. If you lose it, Toolio cannot recover it for you." },
    { question: "Is the document uploaded to a server?", answer: "No. The PDF is encrypted locally in your browser." },
  ],
};

export const signPdfGuide = {
  title: "Sign PDF",
  howToTitle: "How to add a signature to a PDF",
  description: "Draw a visible signature, choose which pages receive it and download the signed copy.",
  steps: [
    { title: "Select a PDF", description: "Choose a PDF up to 100 MB. The tool checks the document and page count in your browser." },
    { title: "Draw your signature", description: "Use a mouse, trackpad or touchscreen to draw in the signature area. Redraw it if needed." },
    { title: "Choose pages", description: "Apply the signature to the front page, one selected page, or all pages." },
    { title: "Sign and download", description: "Select Sign PDF to add the visible signature near the lower right of the chosen pages, then download the result." },
  ],
  faqs: [
    { question: "Is this a legally verifiable digital signature?", answer: "This tool adds a visible image of your drawn signature. It does not create a certificate-based cryptographic signature or independently verify identity." },
    { question: "Where does the signature appear?", answer: "The signature is placed near the lower-right corner of each page you selected." },
    { question: "Can I sign just one page or every page?", answer: "Yes. Choose Front page, One page and select a page number, or All pages before signing." },
    { question: "Can I redraw or clear my signature?", answer: "Yes. Select Clear signature to remove the drawing, then draw it again before signing." },
    { question: "Does the tool upload my document or signature?", answer: "No. The PDF and drawn signature are processed locally in your browser." },
  ],
};
