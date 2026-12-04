import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Layers,
  Loader2,
  Play,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CHECKOUT_API_SAMPLE_LOGS } from '../data/sampleLogs';
import { formatTimestampShort } from '../engine/exporter';
import { AnalysisResult, LogLevel, ParsedLogEntry } from '../types/debugflow';
import { SeverityText } from './SeverityText';
import { StackTraceViewer } from './StackTraceViewer';

interface LogAnalyzerViewProps {
  rawInput: string;
  sourceFileName: string | null;
  analysis: AnalysisResult;
  onAnalyze: (newRawInput: string, fileName: string | null) => void;
  onInspectGroupForEntry: (entry: ParsedLogEntry) => void;
  triggerFilePickerSignal: number;
}

type SortField = 'lineNumber' | 'timestamp' | 'level';
type SortDir = 'asc' | 'desc';

const ALLOWED_EXTENSIONS = ['.log', '.txt', '.json'];
const LEVEL_WEIGHT: Record<LogLevel, number> = {
  ERROR: 4,
  WARN: 3,
  INFO: 2,
  DEBUG: 1,
};

export function LogAnalyzerView({
  rawInput,
  sourceFileName,
  analysis,
  onAnalyze,
  onInspectGroupForEntry,
  triggerFilePickerSignal,
}: LogAnalyzerViewProps) {
  const [draftInput, setDraftInput] = useState(rawInput);
  const [draftFileName, setDraftFileName] = useState<string | null>(sourceFileName);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Table controls
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LogLevel | 'ALL'>('ALL');
  const [stackOnly, setStackOnly] = useState(false);
  const [sortField, setSortField] = useState<SortField>('lineNumber');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [showMalformed, setShowMalformed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastSignalRef = useRef(triggerFilePickerSignal);

  // Sync draft when switching projects or resetting demo
  useEffect(() => {
    setDraftInput(rawInput);
    setDraftFileName(sourceFileName);
    setPage(1);
    setExpandedEntryId(null);
  }, [rawInput, sourceFileName]);

  // Allow TopNav "Upload Logs" button to trigger file input directly
  useEffect(() => {
    if (triggerFilePickerSignal > lastSignalRef.current) {
      lastSignalRef.current = triggerFilePickerSignal;
      fileInputRef.current?.click();
    }
  }, [triggerFilePickerSignal]);

  const hasUnsavedChanges = draftInput !== rawInput;

  const runAnalysis = (content: string, fileName: string | null) => {
    setUploadError(null);
    setIsAnalyzing(true);
    // Yield briefly so the UI renders a visible processing state for large log payloads
    window.setTimeout(() => {
      onAnalyze(content, fileName);
      setIsAnalyzing(false);
      setPage(1);
    }, 80);
  };

  const handleFile = async (file: File) => {
    setUploadError(null);
    const lowerName = file.name.toLowerCase();
    const isValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

    if (!isValidExt) {
      setUploadError(
        `Unsupported file format "${file.name}". Please upload a .log, .txt, or .json file.`
      );
      return;
    }

    if (file.size === 0) {
      setUploadError(`The file "${file.name}" is empty.`);
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setUploadError(
        `The file "${file.name}" exceeds the 15 MB browser analysis limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`
      );
      return;
    }

    try {
      const text = await file.text();
      // Guard against binary files renamed with a .log/.txt extension
      if (text.includes('\u0000')) {
        setUploadError(
          `The file "${file.name}" appears to contain binary data rather than plain text or JSON logs.`
        );
        return;
      }
      setDraftInput(text);
      setDraftFileName(file.name);
      runAnalysis(text, file.name);
    } catch {
      setUploadError(`Could not read "${file.name}". Please check file permissions and try again.`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleLoadSample = () => {
    setDraftInput(CHECKOUT_API_SAMPLE_LOGS);
    setDraftFileName('checkout-api-sample.log');
    runAnalysis(CHECKOUT_API_SAMPLE_LOGS, 'checkout-api-sample.log');
  };

  const handleClear = () => {
    setDraftInput('');
    setDraftFileName(null);
    setUploadError(null);
    onAnalyze('', null);
    setPage(1);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'level' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = analysis.entries.filter((entry) => {
      if (levelFilter !== 'ALL' && entry.level !== levelFilter) return false;
      if (stackOnly && entry.stackTrace.length === 0) return false;
      if (q) {
        const hay = `${entry.message} ${entry.source ?? ''} ${entry.stackTrace.join(' ')} ${entry.timestamp ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'lineNumber') {
        cmp = a.lineNumber - b.lineNumber;
      } else if (sortField === 'timestamp') {
        cmp = (a.timestampMs ?? 0) - (b.timestampMs ?? 0);
      } else if (sortField === 'level') {
        cmp = LEVEL_WEIGHT[a.level] - LEVEL_WEIGHT[b.level];
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [analysis.entries, levelFilter, stackOnly, searchQuery, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedEntries = filteredEntries.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const draftLineCount = draftInput ? draftInput.split(/\r?\n/).length : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#E8ECF1] tracking-tight">Log Analyzer</h1>
          <p className="text-sm text-[#9BA3B0] mt-1">
            Paste raw application logs or upload .log, .txt, and .json files for local browser parsing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".log,.txt,.json,application/json,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            <FileUp className="w-3.5 h-3.5" />
            Upload File
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9BA3B0] hover:text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load Sample Logs
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!draftInput && analysis.summary.totalLogs === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9BA3B0] hover:text-[#F87171] disabled:opacity-40 bg-[#1A1E25] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Upload / Validation error banner */}
      {uploadError && (
        <div
          role="alert"
          className="bg-[#1E1416] border border-[#5B2127] rounded-md px-4 py-3 flex items-center justify-between gap-3 text-sm text-[#FCA5A5]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#F87171]" />
            <span>{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss error"
            className="text-[#FCA5A5] hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Raw Log Editor & Dropzone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`bg-[#13161B] border rounded-lg overflow-hidden transition-colors ${
          isDragging ? 'border-[#3B82F6] bg-[#151B26]' : 'border-[#252A33]'
        }`}
      >
        <div className="px-4 py-2.5 bg-[#161A20] border-b border-[#252A33] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#9BA3B0] font-mono tabular-nums">
            <span className="text-[#E8ECF1] font-medium">
              {draftFileName ?? 'Pasted Log Buffer'}
            </span>
            <span className="text-[#4B5563]" aria-hidden="true">
              ·
            </span>
            <span>{draftLineCount} lines</span>
            {hasUnsavedChanges && (
              <>
                <span className="text-[#4B5563]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#FBBF24]">Unanalyzed edits</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => runAnalysis(draftInput, draftFileName)}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white rounded-md transition-colors whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Analyze Logs
              </>
            )}
          </button>
        </div>

        <textarea
          value={draftInput}
          onChange={(e) => setDraftInput(e.target.value)}
          spellCheck={false}
          rows={11}
          placeholder="Paste plain-text application logs, JSON arrays, or NDJSON lines here — or drag and drop a .log, .txt, or .json file onto this panel..."
          aria-label="Raw application log input"
          className="w-full bg-[#0D0F12] text-[#E8ECF1] font-mono text-xs leading-6 p-4 resize-y focus:outline-none placeholder:text-[#4B5563]"
        />
      </section>

      {/* Parsed Metrics Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-[#13161B] border border-[#252A33] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#252A33]">
        <div className="px-4 py-3">
          <div className="text-xs text-[#9BA3B0]">Total Logs</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#E8ECF1]">
            {analysis.summary.totalLogs}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-[#9BA3B0]">Errors</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F87171]">
            {analysis.summary.errorCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-[#9BA3B0]">Warnings</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#FBBF24]">
            {analysis.summary.warnCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-[#9BA3B0]">Info</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#7DD3FC]">
            {analysis.summary.infoCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-[#9BA3B0]">Debug</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#9BA3B0]">
            {analysis.summary.debugCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-[#9BA3B0]">Unique Error Types</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#E8ECF1]">
            {analysis.summary.uniqueErrorTypes}
          </div>
        </div>
      </section>

      {/* Malformed Lines Disclosure */}
      {analysis.malformedLines.length > 0 && (
        <section className="bg-[#13161B] border border-[#252A33] rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMalformed((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#1A1E25] transition-colors"
          >
            <div className="flex items-center gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span className="font-medium text-[#E8ECF1]">
                {analysis.malformedLines.length}{' '}
                {analysis.malformedLines.length === 1 ? 'line' : 'lines'} could not be parsed cleanly
              </span>
              <span className="text-[#6B7280]">
                Valid entries were still extracted below.
              </span>
            </div>
            {showMalformed ? (
              <ChevronDown className="w-4 h-4 text-[#9BA3B0]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#9BA3B0]" />
            )}
          </button>

          {showMalformed && (
            <div className="border-t border-[#252A33] divide-y divide-[#252A33] bg-[#0D0F12]">
              {analysis.malformedLines.map((item) => (
                <div key={`${item.lineNumber}-${item.raw}`} className="px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-[#9BA3B0] mb-1">
                    <span className="font-mono tabular-nums text-[#FBBF24]">
                      Line {item.lineNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.reason}</span>
                  </div>
                  <code className="block font-mono text-[#E8ECF1] break-all">{item.raw}</code>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Parsed Log Entries Table */}
      <section className="bg-[#13161B] border border-[#252A33] rounded-lg overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[#252A33] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search messages, sources, or stack frames..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#0D0F12] border border-[#252A33] rounded-md text-[#E8ECF1] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented severity filter */}
            <div className="inline-flex items-center p-0.5 bg-[#0D0F12] border border-[#252A33] rounded-md">
              {(['ALL', 'ERROR', 'WARN', 'INFO', 'DEBUG'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevelFilter(lvl);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap ${
                    levelFilter === lvl
                      ? 'bg-[#1D232E] text-[#E8ECF1]'
                      : 'text-[#9BA3B0] hover:text-[#E8ECF1]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setStackOnly((prev) => !prev);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap ${
                stackOnly
                  ? 'bg-[#1D232E] border-[#3B82F6] text-[#E8ECF1]'
                  : 'bg-[#0D0F12] border-[#252A33] text-[#9BA3B0] hover:text-[#E8ECF1]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Stack Traces Only
            </button>
          </div>
        </div>

        {/* Data table */}
        {paginatedEntries.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#252A33] bg-[#161A20] text-xs font-medium text-[#9BA3B0]">
                    <th className="py-2.5 px-4 w-20">
                      <button
                        type="button"
                        onClick={() => toggleSort('lineNumber')}
                        className="inline-flex items-center gap-1 hover:text-[#E8ECF1] whitespace-nowrap"
                      >
                        Line
                        {sortField === 'lineNumber' &&
                          (sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          ))}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 w-32">
                      <button
                        type="button"
                        onClick={() => toggleSort('timestamp')}
                        className="inline-flex items-center gap-1 hover:text-[#E8ECF1] whitespace-nowrap"
                      >
                        Time
                        {sortField === 'timestamp' &&
                          (sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          ))}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 w-24">
                      <button
                        type="button"
                        onClick={() => toggleSort('level')}
                        className="inline-flex items-center gap-1 hover:text-[#E8ECF1] whitespace-nowrap"
                      >
                        Level
                        {sortField === 'level' &&
                          (sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          ))}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 w-36">Source</th>
                    <th className="py-2.5 px-4">Message</th>
                    <th className="py-2.5 px-4 w-28 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252A33] text-xs">
                  {paginatedEntries.map((entry) => {
                    const isExpanded = expandedEntryId === entry.id;
                    return (
                      <LogEntryRow
                        key={entry.id}
                        entry={entry}
                        isExpanded={isExpanded}
                        onToggleExpand={() =>
                          setExpandedEntryId((prev) => (prev === entry.id ? null : entry.id))
                        }
                        onInspectGroup={() => onInspectGroupForEntry(entry)}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            <div className="px-4 py-3 border-t border-[#252A33] flex flex-wrap items-center justify-between gap-3 text-xs text-[#9BA3B0]">
              <div className="font-mono tabular-nums">
                Showing {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredEntries.length)} of {filteredEntries.length}{' '}
                entries
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5">
                  <span>Rows:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="bg-[#0D0F12] border border-[#252A33] rounded px-2 py-1 text-xs text-[#E8ECF1] font-mono focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value={15}>15</option>
                    <option value={30}>30</option>
                    <option value={50}>50</option>
                  </select>
                </label>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="p-1.5 rounded border border-[#252A33] bg-[#0D0F12] text-[#E8ECF1] disabled:opacity-40 hover:bg-[#1A1E25]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 font-mono tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="p-1.5 rounded border border-[#252A33] bg-[#0D0F12] text-[#E8ECF1] disabled:opacity-40 hover:bg-[#1A1E25]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="p-10 text-center text-sm text-[#6B7280]">
            {analysis.entries.length === 0
              ? 'No parsed log entries yet. Paste logs above or upload a file and click Analyze Logs.'
              : 'No log entries match your active search or severity filter.'}
          </div>
        )}
      </section>
    </div>
  );
}

function LogEntryRow({
  entry,
  isExpanded,
  onToggleExpand,
  onInspectGroup,
}: {
  entry: ParsedLogEntry;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onInspectGroup: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggleExpand}
        className={`cursor-pointer transition-colors ${
          isExpanded ? 'bg-[#1A1E25]' : 'hover:bg-[#181C23]'
        }`}
      >
        <td className="py-2.5 px-4 font-mono tabular-nums text-[#6B7280] align-top">
          {entry.lineNumber}
        </td>
        <td className="py-2.5 px-4 font-mono tabular-nums text-[#9BA3B0] align-top whitespace-nowrap">
          {formatTimestampShort(entry.timestamp)}
        </td>
        <td className="py-2.5 px-4 align-top">
          <SeverityText level={entry.level} />
        </td>
        <td className="py-2.5 px-4 font-mono text-[#9BA3B0] align-top truncate max-w-[140px]">
          {entry.source ?? '—'}
        </td>
        <td className="py-2.5 px-4 font-mono text-[#E8ECF1] align-top break-words max-w-xl">
          <div>{entry.message}</div>
          {entry.stackTrace.length > 0 && !isExpanded && (
            <div className="mt-1 text-[11px] text-[#60A5FA] inline-flex items-center gap-1">
              <Layers className="w-3 h-3" />
              {entry.parsedFrames.length} stack frames attached
            </div>
          )}
        </td>
        <td className="py-2.5 px-4 text-right align-top whitespace-nowrap">
          <span className="inline-flex items-center gap-1 text-[#9BA3B0]">
            {isExpanded ? 'Hide' : 'Inspect'}
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </span>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-[#111419]">
          <td colSpan={6} className="px-5 py-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA3B0]">
              <div className="flex flex-wrap items-center gap-2 font-mono">
                <span>Normalized:</span>
                <span className="text-[#E8ECF1]">{entry.normalizedMessage}</span>
              </div>
              {(entry.level === 'ERROR' || entry.level === 'WARN') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectGroup();
                  }}
                  className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap"
                >
                  Open in Error Explorer
                </button>
              )}
            </div>

            {entry.stackTrace.length > 0 && (
              <StackTraceViewer
                lines={entry.stackTrace}
                frames={entry.parsedFrames}
                defaultExpanded
                compact
              />
            )}

            <div>
              <div className="text-[11px] font-medium text-[#6B7280] mb-1">Raw log entry</div>
              <pre className="font-mono text-xs text-[#9BA3B0] bg-[#0D0F12] border border-[#252A33] rounded p-3 overflow-x-auto whitespace-pre-wrap break-all">
                {entry.raw}
              </pre>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
