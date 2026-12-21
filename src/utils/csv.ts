import type { ExtractedTable } from '../types.ts';

function neutralizeFormulaCell(raw: string): string {
  const value = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeCsvCell(raw: string): string {
  const safe = neutralizeFormulaCell(raw);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportTableToCsv(table: ExtractedTable, fileBaseName?: string): void {
  const lines: string[] = [];
  if (table.headers.length > 0) {
    lines.push(table.headers.map(escapeCsvCell).join(','));
  }
  for (const row of table.rows) {
    lines.push(row.map((cell) => escapeCsvCell(String(cell ?? ''))).join(','));
  }

  const csvContent = lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const safeTitle = (fileBaseName || table.title || 'extracted-table')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeTitle || 'table'}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function parseNumericValue(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = String(raw)
    .trim()
    .replace(/[$,€£%\s,]/g, '')
    .replace(/^\((.+)\)$/, '-$1');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface NumericSeriesData {
  labelColumnIndex: number;
  valueColumnIndices: number[];
  labels: string[];
  seriesNames: string[];
  matrix: number[][];
  maxAbs: number;
}

export function extractNumericSeries(table: ExtractedTable): NumericSeriesData | null {
  if (!table.headers.length || !table.rows.length) return null;

  const colCount = table.headers.length;
  const numericCols: number[] = [];

  for (let c = 0; c < colCount; c++) {
    let validCount = 0;
    let nonEmpty = 0;
    for (const row of table.rows.slice(0, 24)) {
      const cell = (row[c] ?? '').trim();
      if (!cell) continue;
      nonEmpty++;
      if (parseNumericValue(cell) !== null) validCount++;
    }
    if (nonEmpty > 0 && validCount / nonEmpty >= 0.6) {
      numericCols.push(c);
    }
  }

  if (numericCols.length === 0) return null;

  // Prefer the first non-numeric column for row labels
  let labelCol = 0;
  for (let c = 0; c < colCount; c++) {
    if (!numericCols.includes(c)) {
      labelCol = c;
      break;
    }
  }

  // Filter out the label column if it accidentally got selected
  const valueCols = numericCols.filter((c) => c !== labelCol).slice(0, 6);
  if (valueCols.length === 0) {
    if (numericCols.length >= 1) {
      valueCols.push(numericCols[0]);
    } else {
      return null;
    }
  }

  const slicedRows = table.rows.slice(0, 12);
  const labels = slicedRows.map((row, i) => {
    const candidate = (row[labelCol] ?? '').trim();
    return candidate ? candidate.slice(0, 20) : `Row ${i + 1}`;
  });
  const seriesNames = valueCols.map((c) => (table.headers[c] || `Col ${c + 1}`).slice(0, 18));

  let maxAbs = 0;
  const matrix = slicedRows.map((row) =>
    valueCols.map((c) => {
      const val = parseNumericValue(row[c]) ?? 0;
      if (Math.abs(val) > maxAbs) maxAbs = Math.abs(val);
      return val;
    }),
  );

  if (maxAbs <= 0) return null;

  return {
    labelColumnIndex: labelCol,
    valueColumnIndices: valueCols,
    labels,
    seriesNames,
    matrix,
    maxAbs,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
