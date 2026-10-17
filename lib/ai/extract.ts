import "server-only";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { validateDocumentFile } from "@/lib/services/document-service";

export interface ExtractedPage {
  page: number;
  text: string;
}

export interface ExtractedDocument {
  text: string;
  pages?: ExtractedPage[];
}

/**
 * Extracts plain text and per-page content (when available) from PDF, DOCX, and TXT files.
 * Validates magic bytes, file extensions, and file sizes.
 */
export async function extractDocument(file: {
  name: string;
  type: string;
  size: number;
  buffer: Buffer | Uint8Array;
}): Promise<ExtractedDocument> {
  const { buffer } = validateDocumentFile(file);
  const ext = file.name.split(".").pop()?.toLowerCase();

  if (ext === "pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const pages: ExtractedPage[] = (result.pages || []).map((p) => ({
        page: p.num,
        text: p.text || "",
      }));
      return {
        text: result.text || pages.map((p) => p.text).join("\n\n"),
        pages: pages.length > 0 ? pages : undefined,
      };
    } finally {
      await parser.destroy();
    }
  }

  if (ext === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value || "";
    return {
      text,
      // DOCX has no strict physical page structure in raw text extraction
      pages: [
        {
          page: 1,
          text,
        },
      ],
    };
  }

  if (ext === "txt") {
    const text = buffer.toString("utf-8");
    return {
      text,
      pages: [
        {
          page: 1,
          text,
        },
      ],
    };
  }

  throw new Error(`Unsupported document extension '.${ext}'`);
}
