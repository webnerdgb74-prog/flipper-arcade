import { useRef, useState, type DragEvent } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ChatMessage, DocumentAnalysis, ExtractedTable } from '../types.ts';
import { exportTableToCsv, extractNumericSeries, formatFileSize } from '../utils/csv.ts';

interface DocumentDrawerProps {
  open: boolean;
  onClose: () => void;
  documents: DocumentAnalysis[];
  activeDocId: string | null;
  onSelectDoc: (id: string) => void;
  onRemoveDoc: (id: string) => void;
  onDocumentAnalyzed: (doc: DocumentAnalysis) => void;
  onVisualizeTable: (table: ExtractedTable) => void;
}

type DrawerTab = 'summary' | 'tables' | 'ask';

function fileIcon(fileType: string) {
  const t = fileType.toUpperCase();
  if (t === 'XLSX' || t === 'XLS' || t === 'CSV') return FileSpreadsheet;
  if (t === 'PPTX' || t === 'PPT') return Presentation;
  return FileText;
}

export function DocumentDrawer({
  open,
  onClose,
  documents,
  activeDocId,
  onSelectDoc,
  onRemoveDoc,
  onDocumentAnalyzed,
  onVisualizeTable,
}: DocumentDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<DrawerTab>('summary');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [selectedTableIndex, setSelectedTableIndex] = useState(0);
  const [tableSearch, setTableSearch] = useState('');

  const [chatsByDoc, setChatsByDoc] = useState<Record<string, ChatMessage[]>>({});
  const [questionInput, setQuestionInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const activeDoc = documents.find((d) => d.id === activeDocId) ?? documents[0] ?? null;
  const activeMessages = activeDoc ? chatsByDoc[activeDoc.id] ?? [] : [];
  const activeTable = activeDoc?.tables[selectedTableIndex] ?? activeDoc?.tables[0] ?? null;

  const filteredRows = (() => {
    if (!activeTable) return [];
    const q = tableSearch.trim().toLowerCase();
    if (!q) return activeTable.rows;
    return activeTable.rows.filter((row) =>
      row.some((cell) => String(cell).toLowerCase().includes(q)),
    );
  })();

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/documents/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze document.');
      }
      onDocumentAnalyzed(data as DocumentAnalysis);
      setSelectedTableIndex(0);
      setTableSearch('');
      setTab('summary');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleUploadFile(file);
    }
  };

  const handleAsk = async (presetQuestion?: string) => {
    if (!activeDoc) return;
    const text = (presetQuestion ?? questionInput).trim();
    if (!text || asking) return;

    setAskError(null);
    setQuestionInput('');
    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    const priorHistory = activeMessages.map((m) => ({ role: m.role, text: m.text }));
    setChatsByDoc((prev) => ({
      ...prev,
      [activeDoc.id]: [...(prev[activeDoc.id] ?? []), userMsg],
    }));

    setAsking(true);
    try {
      const res = await fetch('/api/documents/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          fileName: activeDoc.fileName,
          contextText: activeDoc.contextText,
          history: priorHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate an answer.');
      }
      const assistantMsg: ChatMessage = {
        id: `m-${Date.now()}-a`,
        role: 'assistant',
        text: data.answer,
        createdAt: new Date().toISOString(),
      };
      setChatsByDoc((prev) => ({
        ...prev,
        [activeDoc.id]: [...(prev[activeDoc.id] ?? []), assistantMsg],
      }));
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setAsking(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Document analyzer"
      className="fixed inset-y-0 right-0 z-40 flex w-[min(520px,100vw)] flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-slate-900">
            Analyze Documents
          </h2>
          <p className="text-xs text-slate-500">
            PDF · Word (.docx) · Excel (.xlsx / .csv) · PowerPoint (.pptx)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close document panel"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Upload Dropzone */}
      <div className="border-b border-slate-200 px-5 py-3.5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors ${
            dragActive
              ? 'border-amber-500 bg-amber-50'
              : 'border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100/70'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {uploading ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-amber-600" />
            ) : (
              <Upload className="h-5 w-5 shrink-0 text-slate-500" />
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">
                {uploading ? 'Analyzing document...' : 'Drop a file or click to browse'}
              </p>
              <p className="text-xs text-slate-500">Up to 20 MB · extracts summaries & tables</p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.xls,.csv,.pptx,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadFile(file);
              e.target.value = '';
            }}
          />
        </div>
        {uploadError && (
          <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {uploadError}
          </p>
        )}
      </div>

      {/* Session Documents Strip */}
      {documents.length > 0 && (
        <div className="drawer-scroll flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 px-5 py-2">
          {documents.map((doc) => {
            const Icon = fileIcon(doc.fileType);
            const active = activeDoc?.id === doc.id;
            return (
              <div
                key={doc.id}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectDoc(doc.id);
                    setSelectedTableIndex(0);
                    setTableSearch('');
                  }}
                  className="flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[140px] truncate">{doc.fileName}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${doc.fileName}`}
                  onClick={() => onRemoveDoc(doc.id)}
                  className={`ml-0.5 rounded p-0.5 transition-colors ${
                    active ? 'hover:bg-white/20 text-white/75' : 'hover:bg-slate-300 text-slate-500'
                  }`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Body */}
      {!activeDoc ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">No document loaded yet</h3>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
            Upload a PDF report, Word document, Excel workbook, CSV, or PowerPoint deck to get
            instant key takeaways, extracted tables, Q&A answers, and optional 3D table rendering.
          </p>
        </div>
      ) : (
        <>
          {/* Meta & Tabs */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['summary', 'tables', 'ask'] as DrawerTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                    tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'tables' ? `Tables (${activeDoc.tables.length})` : t}
                </button>
              ))}
            </div>
            <div className="truncate text-[11px] text-slate-500 tabular-nums">
              {activeDoc.fileType} · {formatFileSize(activeDoc.fileSize)}
            </div>
          </div>

          {/* Tab content */}
          <div className="drawer-scroll flex-1 overflow-y-auto px-5 py-4">
            {tab === 'summary' && (
              <div className="space-y-5">
                <div>
                  <div className="mb-1 text-xs text-slate-500">
                    {activeDoc.documentType}
                    {activeDoc.stats.pageOrSlideCount ? ` · ${activeDoc.stats.pageOrSlideCount} slides` : ''}
                    {activeDoc.stats.sheetCount ? ` · ${activeDoc.stats.sheetCount} sheets` : ''}
                    {` · ${activeDoc.stats.wordCount.toLocaleString()} words`}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    Executive Summary
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{activeDoc.summary}</p>
                </div>

                {activeDoc.keyTakeaways.length > 0 && (
                  <div className="border-t border-slate-200 pt-4">
                    <h4 className="mb-2.5 text-sm font-semibold text-slate-900">Key Takeaways</h4>
                    <ul className="space-y-2">
                      {activeDoc.keyTakeaways.map((item, idx) => (
                        <li key={idx} className="flex gap-2.5 text-sm leading-relaxed text-slate-700">
                          <span className="mt-0.5 font-mono text-xs font-medium text-amber-600 tabular-nums">
                            0{idx + 1}.
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeDoc.actionItems.length > 0 && (
                  <div className="border-t border-slate-200 pt-4">
                    <h4 className="mb-2.5 text-sm font-semibold text-slate-900">
                      Next Steps & Watchpoints
                    </h4>
                    <ul className="space-y-1.5 text-sm leading-relaxed text-slate-700">
                      {activeDoc.actionItems.map((item, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span aria-hidden="true" className="text-slate-400">
                            •
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeDoc.suggestedQuestions.length > 0 && (
                  <div className="border-t border-slate-200 pt-4">
                    <h4 className="mb-2.5 text-sm font-semibold text-slate-900">Ask Follow-Ups</h4>
                    <div className="flex flex-col gap-1.5">
                      {activeDoc.suggestedQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setTab('ask');
                            void handleAsk(q);
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'tables' && (
              <div className="space-y-4">
                {activeDoc.tables.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">
                    No structured tables were detected in this document.
                  </p>
                ) : (
                  <>
                    {activeDoc.tables.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeDoc.tables.map((t, idx) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setSelectedTableIndex(idx);
                              setTableSearch('');
                            }}
                            className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
                              selectedTableIndex === idx
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {t.title}
                          </button>
                        ))}
                      </div>
                    )}

                    {activeTable && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {activeTable.title}
                            </h3>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {activeTable.rows.length} rows · {activeTable.headers.length} columns
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {extractNumericSeries(activeTable) && (
                              <button
                                type="button"
                                onClick={() => onVisualizeTable(activeTable)}
                                className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
                              >
                                <BarChart3 className="h-3.5 w-3.5" />
                                <span>Visualize in 3D</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => exportTableToCsv(activeTable, activeTable.title)}
                              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>CSV</span>
                            </button>
                          </div>
                        </div>

                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={tableSearch}
                            onChange={(e) => setTableSearch(e.target.value)}
                            placeholder="Filter rows..."
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                          />
                        </div>

                        <div className="drawer-scroll overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead className="bg-slate-50 text-slate-700">
                              <tr>
                                {activeTable.headers.map((h, i) => (
                                  <th
                                    key={i}
                                    className="whitespace-nowrap border-b border-slate-200 px-3 py-2 font-semibold"
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredRows.slice(0, 120).map((row, ri) => (
                                <tr key={ri} className="hover:bg-slate-50/70">
                                  {activeTable.headers.map((_h, ci) => (
                                    <td
                                      key={ci}
                                      className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-700 tabular-nums"
                                    >
                                      {row[ci] ?? ''}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {tab === 'ask' && (
              <div className="flex h-full flex-col">
                <div className="flex-1 space-y-3 pb-4">
                  {activeMessages.length === 0 ? (
                    <div className="space-y-3 py-4">
                      <p className="text-xs text-slate-500">
                        Ask anything about <span className="font-medium text-slate-800">{activeDoc.fileName}</span>. Answers are grounded strictly in the uploaded file.
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {activeDoc.suggestedQuestions.map((q, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void handleAsk(q)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    activeMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'ml-8 bg-slate-900 text-white'
                            : 'mr-4 border border-slate-200 bg-slate-50 text-slate-800'
                        }`}
                      >
                        {msg.text}
                      </div>
                    ))
                  )}
                  {asking && (
                    <div className="mr-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                      <span>Searching document...</span>
                    </div>
                  )}
                  {askError && (
                    <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {askError}
                    </div>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAsk();
                  }}
                  className="sticky bottom-0 flex items-center gap-2 border-t border-slate-200 bg-white pt-3"
                >
                  <input
                    type="text"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    placeholder="Ask a question about this file..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={asking || !questionInput.trim()}
                    className="flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Ask</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
