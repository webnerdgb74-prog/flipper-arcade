import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_CONTEXT_CHARS = 60_000;
const MAX_QUESTION_CHARS = 2_000;
const MODEL_NAME = 'gemini-helium';

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.xlsx',
  '.xls',
  '.csv',
  '.pptx',
  '.txt',
  '.md',
]);

interface ExtractedTable {
  id: string;
  title: string;
  source?: string;
  headers: string[];
  rows: string[][];
}

interface ParsedDocument {
  kind: 'pdf' | 'docx' | 'spreadsheet' | 'pptx' | 'text';
  text: string;
  tables: ExtractedTable[];
  pageOrSlideCount?: number;
  sheetCount?: number;
  wordCount: number;
}

interface AnalysisPayload {
  documentType: string;
  summary: string;
  keyTakeaways: string[];
  actionItems: string[];
  tables: Array<{
    title: string;
    source?: string;
    headers: string[];
    rows: string[][];
  }>;
  suggestedQuestions: string[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function stripTags(html: string): string {
  return decodeXmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function parseHtmlTables(html: string, sourceLabel: string): ExtractedTable[] {
  const tables: ExtractedTable[] = [];
  const tableMatches = html.match(/<table[\s\S]*?<\/table>/gi) ?? [];

  tableMatches.forEach((tableHtml, idx) => {
    const rowMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    const parsedRows: string[][] = [];

    for (const rowHtml of rowMatches) {
      const cellMatches = rowHtml.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) ?? [];
      if (cellMatches.length === 0) continue;
      const cells = cellMatches.map((cell) => stripTags(cell));
      if (cells.some((c) => c.length > 0)) {
        parsedRows.push(cells);
      }
    }

    if (parsedRows.length >= 2) {
      const headers = parsedRows[0];
      const maxCols = Math.max(
        headers.length,
        ...parsedRows.slice(1).map((r) => r.length),
      );
      const normalizedHeaders = Array.from({ length: maxCols }, (_, i) =>
        headers[i] && headers[i].trim() ? headers[i].trim() : `Column ${i + 1}`,
      );
      const rows = parsedRows.slice(1, 201).map((r) =>
        Array.from({ length: maxCols }, (_, i) => (r[i] ?? '').trim()),
      );

      tables.push({
        id: `docx-table-${idx + 1}`,
        title: `Table ${idx + 1}`,
        source: sourceLabel,
        headers: normalizedHeaders,
        rows,
      });
    }
  });

  return tables;
}

function formatTablesAsText(tables: ExtractedTable[], maxRowsPerTable = 25): string {
  if (tables.length === 0) return '';
  return tables
    .slice(0, 10)
    .map((t) => {
      const headerLine = `| ${t.headers.join(' | ')} |`;
      const sepLine = `| ${t.headers.map(() => '---').join(' | ')} |`;
      const bodyLines = t.rows
        .slice(0, maxRowsPerTable)
        .map((r) => `| ${r.join(' | ')} |`);
      const extraNote =
        t.rows.length > maxRowsPerTable
          ? `\n...(${t.rows.length - maxRowsPerTable} more rows)`
          : '';
      return `Table: ${t.title}${t.source ? ` (${t.source})` : ''}\n${headerLine}\n${sepLine}\n${bodyLines.join('\n')}${extraNote}`;
    })
    .join('\n\n');
}

async function parseDocx(buffer: Buffer): Promise<ParsedDocument> {
  const [rawResult, htmlResult] = await Promise.all([
    mammoth.extractRawText({ buffer }),
    mammoth.convertToHtml({ buffer }),
  ]);
  const text = (rawResult.value || '').trim();
  const tables = parseHtmlTables(htmlResult.value || '', 'Word Document');
  return {
    kind: 'docx',
    text,
    tables,
    wordCount: countWords(text),
  };
}

function parseSpreadsheet(buffer: Buffer, fileName: string): ParsedDocument {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetNames = workbook.SheetNames.slice(0, 12);
  const tables: ExtractedTable[] = [];
  const textSections: string[] = [];
  let totalWords = 0;

  for (let s = 0; s < sheetNames.length; s++) {
    const sheetName = sheetNames[s];
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });

    const nonEmptyRows = rawMatrix
      .map((row) => row.map((cell) => String(cell ?? '').trim()))
      .filter((row) => row.some((c) => c.length > 0));

    if (nonEmptyRows.length === 0) continue;

    // Trim trailing completely empty columns
    let maxCols = 0;
    for (const row of nonEmptyRows) {
      for (let c = row.length - 1; c >= 0; c--) {
        if (row[c].length > 0) {
          if (c + 1 > maxCols) maxCols = c + 1;
          break;
        }
      }
    }
    if (maxCols === 0) continue;
    maxCols = Math.min(maxCols, 32);

    const headerRow = nonEmptyRows[0];
    const headers = Array.from({ length: maxCols }, (_, i) =>
      headerRow[i] && headerRow[i].length > 0 ? headerRow[i] : `Column ${i + 1}`,
    );
    const dataRows = nonEmptyRows.slice(1, 201).map((row) =>
      Array.from({ length: maxCols }, (_, i) => row[i] ?? ''),
    );

    const table: ExtractedTable = {
      id: `sheet-${s + 1}`,
      title: sheetName || `Sheet ${s + 1}`,
      source: fileName,
      headers,
      rows: dataRows,
    };
    tables.push(table);

    const sampleLines = [
      `Sheet: ${sheetName} (${nonEmptyRows.length - 1} rows, ${maxCols} columns)`,
      `Headers: ${headers.join(' | ')}`,
      ...dataRows.slice(0, 40).map((r) => r.join(' | ')),
    ];
    const sectionText = sampleLines.join('\n');
    textSections.push(sectionText);
    totalWords += countWords(sectionText);
  }

  return {
    kind: 'spreadsheet',
    text: textSections.join('\n\n'),
    tables,
    sheetCount: workbook.SheetNames.length,
    wordCount: totalWords,
  };
}

function extractXmlTextRuns(xml: string): string[] {
  const paragraphs = xml.match(/<a:p\b[\s\S]*?<\/a:p>/gi) ?? [];
  const lines: string[] = [];
  for (const para of paragraphs) {
    const runs = para.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/gi) ?? [];
    const text = runs
      .map((r) => decodeXmlEntities(r.replace(/<[^>]+>/g, '')))
      .join('')
      .trim();
    if (text) lines.push(text);
  }
  return lines;
}

function extractPptxTables(xml: string, slideNum: number): ExtractedTable[] {
  const tblMatches = xml.match(/<a:tbl\b[\s\S]*?<\/a:tbl>/gi) ?? [];
  const tables: ExtractedTable[] = [];

  tblMatches.forEach((tblXml, idx) => {
    const trMatches = tblXml.match(/<a:tr\b[\s\S]*?<\/a:tr>/gi) ?? [];
    const rowsMatrix: string[][] = [];

    for (const trXml of trMatches) {
      const tcMatches = trXml.match(/<a:tc\b[\s\S]*?<\/a:tc>/gi) ?? [];
      const rowCells = tcMatches.map((tcXml) => extractXmlTextRuns(tcXml).join(' ').trim());
      if (rowCells.some((c) => c.length > 0)) {
        rowsMatrix.push(rowCells);
      }
    }

    if (rowsMatrix.length >= 2) {
      const maxCols = Math.max(...rowsMatrix.map((r) => r.length));
      const headers = Array.from({ length: maxCols }, (_, i) =>
        rowsMatrix[0][i] && rowsMatrix[0][i].trim()
          ? rowsMatrix[0][i].trim()
          : `Column ${i + 1}`,
      );
      const rows = rowsMatrix.slice(1, 101).map((r) =>
        Array.from({ length: maxCols }, (_, i) => (r[i] ?? '').trim()),
      );
      tables.push({
        id: `slide-${slideNum}-table-${idx + 1}`,
        title: `Slide ${slideNum} · Table ${idx + 1}`,
        source: `Slide ${slideNum}`,
        headers,
        rows,
      });
    }
  });

  return tables;
}

async function parsePptx(buffer: Buffer): Promise<ParsedDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      return numA - numB;
    });

  const sections: string[] = [];
  const tables: ExtractedTable[] = [];

  for (const slidePath of slidePaths) {
    const slideNum = parseInt(slidePath.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
    const slideXml = await zip.files[slidePath].async('string');

    // Extract tables before flattening text
    const slideTables = extractPptxTables(slideXml, slideNum);
    tables.push(...slideTables);

    // Strip table XML briefly so text lines stay clean and non-duplicated
    const nonTableXml = slideXml.replace(/<a:tbl\b[\s\S]*?<\/a:tbl>/gi, '');
    const lines = extractXmlTextRuns(nonTableXml);

    // Also pull speaker notes if present
    const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesText = '';
    if (zip.files[notesPath]) {
      const notesXml = await zip.files[notesPath].async('string');
      const notesLines = extractXmlTextRuns(notesXml).filter((l) => !/^\d+$/.test(l));
      if (notesLines.length > 0) {
        notesText = `\nSpeaker Notes: ${notesLines.join(' ')}`;
      }
    }

    const tableSummary =
      slideTables.length > 0 ? `\n${formatTablesAsText(slideTables, 15)}` : '';

    sections.push(
      `--- Slide ${slideNum} ---\n${lines.join('\n') || '(No body text)'}${tableSummary}${notesText}`,
    );
  }

  const combinedText = sections.join('\n\n').trim();
  return {
    kind: 'pptx',
    text: combinedText,
    tables,
    pageOrSlideCount: slidePaths.length,
    wordCount: countWords(combinedText),
  };
}

function getFileExtension(fileName: string): string {
  return path.extname(fileName || '').toLowerCase();
}

function extractJsonObject(raw: string | undefined): AnalysisPayload | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const candidates = [
    trimmed,
    trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''),
  ];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as AnalysisPayload;
      if (parsed && typeof parsed === 'object' && typeof parsed.summary === 'string') {
        return parsed;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    documentType: {
      type: 'string',
      description: 'Short label for what kind of document this is (e.g., Financial Report, Sales Deck, Project Brief, Budget Workbook).',
    },
    summary: {
      type: 'string',
      description: 'A crisp 2-4 sentence executive summary covering the core purpose, key numbers, and conclusions.',
    },
    keyTakeaways: {
      type: 'array',
      items: { type: 'string' },
      description: '4 to 6 concrete, high-signal takeaways containing specific facts or figures when available.',
    },
    actionItems: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 4 practical recommendations, risks, or next steps highlighted by the document.',
    },
    tables: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Descriptive title for the extracted table.' },
          source: { type: 'string', description: 'Page, slide, or section where the table appears.' },
          headers: {
            type: 'array',
            items: { type: 'string' },
            description: 'Column header labels.',
          },
          rows: {
            type: 'array',
            items: {
              type: 'array',
              items: { type: 'string' },
            },
            description: 'Data rows matching headers length.',
          },
        },
        required: ['title', 'headers', 'rows'],
      },
      description: 'Up to 5 structured data tables found in the document (empty array if no tables exist).',
    },
    suggestedQuestions: {
      type: 'array',
      items: { type: 'string' },
      description: '3 sharp follow-up questions a user would genuinely want to ask about this specific document.',
    },
  },
  required: [
    'documentType',
    'summary',
    'keyTakeaways',
    'actionItems',
    'tables',
    'suggestedQuestions',
  ],
};

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/GEMINI_API_KEY is not configured/i.test(msg)) {
    return {
      status: 503,
      message: 'Document analysis requires a configured Gemini API key in Settings > Secrets.',
    };
  }
  if (/PERMISSION_DENIED|API_KEY_INVALID|401|403/i.test(msg)) {
    return {
      status: 403,
      message: 'Unable to authenticate with the Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: msg.length > 240 ? `${msg.slice(0, 240)}...` : msg || 'Unexpected server error.',
  };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = getFileExtension(file.originalname);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file type. Upload PDF, DOCX, XLSX, XLS, CSV, PPTX, TXT, or MD.'));
      return;
    }
    cb(null, true);
  },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/documents/analyze', (req, res) => {
  upload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 20 MB upload limit.' });
        return;
      }
      const message = uploadErr instanceof Error ? uploadErr.message : 'Invalid file upload.';
      res.status(415).json({ error: message });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please attach a document file to analyze.' });
      return;
    }

    const ext = getFileExtension(file.originalname);
    const safeName = path.basename(file.originalname).slice(0, 140);

    try {
      let parsed: ParsedDocument;
      if (ext === '.pdf') {
        parsed = {
          kind: 'pdf',
          text: '',
          tables: [],
          wordCount: 0,
        };
      } else if (ext === '.docx') {
        parsed = await parseDocx(file.buffer);
      } else if (ext === '.xlsx' || ext === '.xls' || ext === '.csv') {
        parsed = parseSpreadsheet(file.buffer, safeName);
      } else if (ext === '.pptx') {
        parsed = await parsePptx(file.buffer);
      } else {
        const text = file.buffer.toString('utf8').trim();
        parsed = {
          kind: 'text',
          text,
          tables: [],
          wordCount: countWords(text),
        };
      }

      const ai = getGeminiClient();

      const systemInstruction =
        'You are an analytical document specialist. Be accurate, concise, and strictly grounded in the provided document. Never invent facts or numbers. When extracting tables, preserve exact numeric values, headers, and row order. Return valid JSON matching the requested schema.';

      let inputPayload: string | Array<Record<string, unknown>>;
      if (parsed.kind === 'pdf') {
        const base64Pdf = file.buffer.toString('base64');
        inputPayload = [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: base64Pdf,
          },
          {
            type: 'text',
            text: `Analyze the attached PDF file "${safeName}". Provide an executive summary, 4-6 key takeaways with concrete numbers, 2-4 action items or notable risks, extract up to 5 structured tables found in the PDF, and suggest 3 insightful follow-up questions.`,
          },
        ];
      } else {
        const truncatedText = parsed.text.slice(0, MAX_CONTEXT_CHARS);
        const tableSection =
          parsed.tables.length > 0
            ? `\n\nPre-extracted tables:\n${formatTablesAsText(parsed.tables, 25)}`
            : '';

        const tableHint =
          parsed.tables.length > 0
            ? 'Deterministic tables have already been extracted; you may leave "tables" empty or include only additional notable tables not listed above.'
            : 'Extract up to 5 structured tables from the text if any tabular data exists.';

        inputPayload = `Analyze the uploaded ${ext.toUpperCase()} document "${safeName}".\n${tableHint}\n\nDocument content:\n${truncatedText || '(Minimal text extracted)'}${tableSection}`;
      }

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: inputPayload as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_SCHEMA,
        },
        store: false,
      });

      const structured = extractJsonObject(interaction.output_text);
      if (!structured) {
        res.status(502).json({
          error: 'The analyzer returned an unexpected format. Please try uploading the document again.',
        });
        return;
      }

      // Combine deterministic tables (Excel/CSV/DOCX/PPTX) with any Gemini-extracted tables
      const aiTables: ExtractedTable[] = (structured.tables || [])
        .filter((t) => Array.isArray(t.headers) && t.headers.length > 0 && Array.isArray(t.rows) && t.rows.length > 0)
        .map((t, idx) => ({
          id: `ai-table-${idx + 1}`,
          title: (t.title || `Extracted Table ${idx + 1}`).slice(0, 80),
          source: t.source ? String(t.source).slice(0, 60) : safeName,
          headers: t.headers.map((h) => String(h ?? '')),
          rows: t.rows.slice(0, 200).map((row) =>
            Array.from({ length: t.headers.length }, (_, i) => String(row[i] ?? '')),
          ),
        }));

      const finalTables =
        parsed.tables.length > 0 ? parsed.tables : aiTables;

      const contextSections = [
        `Document: ${safeName} (${structured.documentType})`,
        `Executive Summary: ${structured.summary}`,
        `Key Takeaways:\n${structured.keyTakeaways.map((k) => `- ${k}`).join('\n')}`,
      ];
      if (parsed.text) {
        contextSections.push(`Source Excerpt:\n${parsed.text.slice(0, 32_000)}`);
      }
      if (finalTables.length > 0) {
        contextSections.push(`Extracted Tables:\n${formatTablesAsText(finalTables, 30)}`);
      }
      const contextText = contextSections.join('\n\n').slice(0, MAX_CONTEXT_CHARS);

      const wordCount =
        parsed.wordCount > 0
          ? parsed.wordCount
          : countWords(`${structured.summary} ${structured.keyTakeaways.join(' ')}`);

      res.json({
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: safeName,
        fileSize: file.size,
        fileType: ext.replace('.', '').toUpperCase() || 'FILE',
        uploadedAt: new Date().toISOString(),
        documentType: structured.documentType || 'Document',
        summary: structured.summary,
        keyTakeaways: Array.isArray(structured.keyTakeaways) ? structured.keyTakeaways : [],
        actionItems: Array.isArray(structured.actionItems) ? structured.actionItems : [],
        tables: finalTables,
        suggestedQuestions: Array.isArray(structured.suggestedQuestions)
          ? structured.suggestedQuestions.slice(0, 4)
          : [],
        contextText,
        stats: {
          pageOrSlideCount: parsed.pageOrSlideCount,
          sheetCount: parsed.sheetCount,
          tableCount: finalTables.length,
          wordCount,
        },
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      console.error('Document analyze error:', err);
      res.status(status).json({ error: message });
    }
  });
});

app.post('/api/documents/ask', async (req, res) => {
  try {
    const body = req.body as {
      question?: unknown;
      contextText?: unknown;
      fileName?: unknown;
      history?: unknown;
    };

    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const contextText = typeof body.contextText === 'string' ? body.contextText.slice(0, MAX_CONTEXT_CHARS) : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName.slice(0, 140) : 'document';

    if (!question) {
      res.status(400).json({ error: 'Please enter a question.' });
      return;
    }
    if (question.length > MAX_QUESTION_CHARS) {
      res.status(400).json({ error: `Question must be under ${MAX_QUESTION_CHARS} characters.` });
      return;
    }
    if (!contextText) {
      res.status(400).json({ error: 'No document context is loaded. Upload a document first.' });
      return;
    }

    const historyItems = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter(
            (item): item is { role: 'user' | 'assistant'; text: string } =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.text === 'string',
          )
          .map((item) => `${item.role === 'user' ? 'User' : 'Assistant'}: ${item.text.slice(0, 1500)}`)
          .join('\n')
      : '';

    const prompt = [
      `Document: "${fileName}"`,
      '',
      'Document Context:',
      contextText,
      historyItems ? `\nPrior Conversation:\n${historyItems}` : '',
      `\nUser Question: ${question}`,
    ]
      .filter(Boolean)
      .join('\n');

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You answer questions strictly using the provided document context and tables. Cite specific numbers, rows, slides, or section headers when relevant. If the answer is not present in the document, say so clearly and concisely. Respond in clean, well-structured plain text with short paragraphs or bullet points (no markdown tables unless requested, and never invent figures).',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'No answer was generated. Please rephrase and try again.' });
      return;
    }

    res.json({ answer });
  } catch (err) {
    const { status, message } = formatApiError(err);
    console.error('Document Q&A error:', err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier 3D server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
