"use client";

/**
 * Free in-browser Arabic/English OCR using `pdfjs-dist` (text layer + page rendering)
 * and `tesseract.js` (`ara+eng` WASM). Runs before uploading to `/api/ocr/extract` so
 * scanned PDFs and images extract real Arabic text locally at zero cost and can then
 * be structured into JSON in <1s by Groq (`openai/gpt-oss-120b`) without hitting Gemini.
 */

const DOCX_EXTENSION = ".docx";
const MAX_PDF_TEXT_PAGES = 6;
const MAX_PDF_OCR_PAGES = 5;
const MIN_EMBEDDED_TEXT_CHARS = 80;

export async function extractTextInBrowser(
  file: File,
  onProgress?: (status: string) => void,
): Promise<string> {
  try {
    const fileName = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || fileName.endsWith(".pdf");
    const isImage = file.type.startsWith("image/");
    if (!isPdf && !isImage) {
      if (fileName.endsWith(DOCX_EXTENSION)) return "";
      return "";
    }

    if (isPdf) {
      onProgress?.("جاري فحص صفحات ملف PDF محلياً...");
      const pdfjs = await import("pdfjs-dist");
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
      }

      const data = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data }).promise;
      const textPageLimit = Math.min(pdf.numPages, MAX_PDF_TEXT_PAGES);
      const textChunks: string[] = [];

      for (let pageNum = 1; pageNum <= textPageLimit; pageNum += 1) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (pageText) {
          textChunks.push(pageText);
        }
      }

      const embeddedText = textChunks.join("\n\n").trim();
      if (embeddedText.replace(/\s+/g, "").length >= MIN_EMBEDDED_TEXT_CHARS) {
        return embeddedText;
      }

      // Scanned PDF (images inside PDF) -> render pages to canvas and run Arabic Tesseract OCR
      const pageLimit = Math.min(pdf.numPages, MAX_PDF_OCR_PAGES);
      onProgress?.("جاري تجهيز محرك القراءة العربي المجاني (OCR)...");
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(["ara", "eng"]);
      const ocrPages: string[] = [];

      try {
        for (let pageNum = 1; pageNum <= pageLimit; pageNum += 1) {
          onProgress?.(`جاري قراءة صفحة ${pageNum} من ${pageLimit} باللغة العربية...`);
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const context = canvas.getContext("2d");
          if (!context) continue;

          await page.render({ canvasContext: context, viewport, canvas }).promise;
          const {
            data: { text },
          } = await worker.recognize(canvas);
          const cleaned = text.trim();
          if (cleaned) {
            ocrPages.push(cleaned);
          }
          canvas.width = 0;
          canvas.height = 0;
        }
      } finally {
        await worker.terminate();
      }

      return ocrPages.join("\n\n--- صفحة ---\n\n").trim();
    }

    // Direct image OCR
    onProgress?.("جاري قراءة النص العربي من الصورة محلياً...");
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker(["ara", "eng"]);
    try {
      const {
        data: { text },
      } = await worker.recognize(file);
      return text.trim();
    } finally {
      await worker.terminate();
    }
  } catch (err) {
    console.warn("[client-ocr] fallback to server:", err);
    return "";
  }
}
