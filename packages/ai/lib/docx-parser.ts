// Importing mammoth dynamically avoids adding weight to server bundle until used.
// mammoth converts DOCX to raw text in pure JavaScript (no native deps).

export type DocxParseResult = {
  text: string;
  pages: number;
  source: 'extracted' | 'fallback';
};

/**
 * Estimate page count for DOCX documents when precise pagination is unavailable.
 * Heuristic: assume ~3000 characters per page (A4, 11 pt, single-spaced).
 */
const estimatePageCount = (characterCount: number): number => {
  return Math.max(1, Math.round(characterCount / 3000));
};

/**
 * Parse a DOCX file from a remote URL and extract raw text.
 */
export async function parseDOCXFromUrl(
  documentUrl: string
): Promise<DocxParseResult> {
  // Download DOCX
  const response = await fetch(documentUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch DOCX: ${response.statusText}`);
  }

  const arrayBuffer = await response.arrayBuffer();

  // Dynamically import mammoth (typed as any to avoid missing type defs)
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
  const mammoth: any =
    (await import('mammoth')).default ?? (await import('mammoth'));

  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const { value: rawText } = await mammoth.extractRawText({
    buffer: arrayBuffer,
  });

  const text = rawText.trim();
  const pages = estimatePageCount(text.length);

  return {
    text,
    pages,
    source: 'extracted',
  };
}

/**
 * Provide fallback logic (currently DOCX always extracted, but kept for parity with PDF API).
 */
export async function parseDOCXWithFallback(
  documentUrl: string
): Promise<DocxParseResult> {
  try {
    return await parseDOCXFromUrl(documentUrl);
  } catch (_error) {
    // Fallback: return empty text with error information encoded (non-sensitive).
    return {
      text: '',
      pages: 0,
      source: 'fallback',
    };
  }
}
