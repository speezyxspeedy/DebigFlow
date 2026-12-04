import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Layers,
  Repeat,
  Search,
} from 'lucide-react';
import {
  formatDurationMs,
  formatTimestampFull,
  formatTimestampShort,
} from '../engine/exporter';
import {
  AnalysisResult,
  ErrorCategory,
  ErrorGroup,
  ErrorStatus,
  InvestigationRecord,
} from '../types/debugflow';
import { SeverityText, StatusText } from './SeverityText';
import { StackTraceViewer } from './StackTraceViewer';

interface ErrorExplorerViewProps {
  analysis: AnalysisResult;
  investigations: Record<string, InvestigationRecord>;
  selectedErrorId: string | null;
  onSelectError: (errorId: string | null) => void;
  onUpdateInvestigation: (errorId: string, status: ErrorStatus, note: string) => void;
  onNavigateToAnalyzer: () => void;
}

type SortField = 'count' | 'lastSeen' | 'firstSeen' | 'level';

const STATUS_OPTIONS: ErrorStatus[] = ['Open', 'Investigating', 'Resolved', 'Ignored'];

export function ErrorExplorerView({
  analysis,
  investigations,
  selectedErrorId,
  onSelectError,
  onUpdateInvestigation,
  onNavigateToAnalyzer,
}: ErrorExplorerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'ERROR' | 'WARN'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<ErrorCategory | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<ErrorStatus | 'ALL'>('ALL');
  const [recurringOnly, setRecurringOnly] = useState(false);
  const [sortField, setSortField] = useState<SortField>('count');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Local draft note for smooth typing + saved feedback
  const [noteDraft, setNoteDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const availableCategories = useMemo(() => {
    const set = new Set<ErrorCategory>();
    for (const g of analysis.errorGroups) set.add(g.category);
    return Array.from(set);
  }, [analysis.errorGroups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = analysis.errorGroups.filter((group) => {
      if (levelFilter !== 'ALL' && group.level !== levelFilter) return false;
      if (categoryFilter !== 'ALL' && group.category !== categoryFilter) return false;
      const status: ErrorStatus = investigations[group.id]?.status ?? 'Open';
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (recurringOnly && !group.isRecurring) return false;
      if (q) {
        const hay = `${group.normalizedMessage} ${group.sampleMessage} ${group.category} ${group.hypotheses.map((h) => h.title).join(' ')} ${investigations[group.id]?.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'count') cmp = a.count - b.count;
      else if (sortField === 'lastSeen') cmp = (a.lastSeenMs ?? 0) - (b.lastSeenMs ?? 0);
      else if (sortField === 'firstSeen') cmp = (a.firstSeenMs ?? 0) - (b.firstSeenMs ?? 0);
      else cmp = (a.level === 'ERROR' ? 2 : 1) - (b.level === 'ERROR' ? 2 : 1);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    analysis.errorGroups,
    investigations,
    searchQuery,
    levelFilter,
    categoryFilter,
    statusFilter,
    recurringOnly,
    sortField,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedGroups = filteredGroups.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeGroup: ErrorGroup | null = useMemo(() => {
    if (selectedErrorId) {
      const found = analysis.errorGroups.find((g) => g.id === selectedErrorId);
      if (found) return found;
    }
    return filteredGroups[0] ?? analysis.errorGroups[0] ?? null;
  }, [selectedErrorId, analysis.errorGroups, filteredGroups]);

  const activeInvestigation = activeGroup ? investigations[activeGroup.id] : undefined;
  const activeStatus: ErrorStatus = activeInvestigation?.status ?? 'Open';

  useEffect(() => {
    setNoteDraft(activeInvestigation?.note ?? '');
    setSavedNotice(false);
  }, [activeGroup?.id, activeInvestigation?.note]);

  const handleSaveNote = () => {
    if (!activeGroup) return;
    onUpdateInvestigation(activeGroup.id, activeStatus, noteDraft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleStatusChange = (nextStatus: ErrorStatus) => {
    if (!activeGroup) return;
    onUpdateInvestigation(activeGroup.id, nextStatus, noteDraft);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  if (analysis.errorGroups.length === 0) {
    return (
      <div className="bg-[#13161B] border border-[#252A33] rounded-lg p-10 text-center max-w-2xl mx-auto mt-8">
        <h2 className="text-lg font-semibold text-[#E8ECF1] mb-2">
          No errors or warnings detected
        </h2>
        <p className="text-sm text-[#9BA3B0] mb-6">
          Analyze a log file containing ERROR or WARN entries to group duplicate signatures, inspect stack traces, and record investigation notes.
        </p>
        <button
          type="button"
          onClick={onNavigateToAnalyzer}
          className="px-4 py-2 text-sm font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors"
        >
          Go to Log Analyzer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#E8ECF1] tracking-tight">
            Error Explorer & Debugging Workspace
          </h1>
          <p className="text-sm text-[#9BA3B0] mt-1">
            Normalized duplicate grouping, expandable stack traces, rule-based hypotheses, and persistent triage notes.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-[#9BA3B0]">
          {analysis.errorGroups.length} signatures · {analysis.recurringPatterns.length} recurring
        </div>
      </div>

      {/* Filters bar */}
      <div className="bg-[#13161B] border border-[#252A33] rounded-lg p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by error signature, category, hypothesis, or note..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#0D0F12] border border-[#252A33] rounded-md text-[#E8ECF1] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <div className="inline-flex items-center p-0.5 bg-[#0D0F12] border border-[#252A33] rounded-md">
          {(['ALL', 'ERROR', 'WARN'] as const).map((lvl) => (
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

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as ErrorCategory | 'ALL');
            setPage(1);
          }}
          className="px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#252A33] rounded-md text-[#E8ECF1] focus:outline-none focus:border-[#3B82F6]"
        >
          <option value="ALL">All Categories</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ErrorStatus | 'ALL');
            setPage(1);
          }}
          className="px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#252A33] rounded-md text-[#E8ECF1] focus:outline-none focus:border-[#3B82F6]"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            setRecurringOnly((prev) => !prev);
            setPage(1);
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap ${
            recurringOnly
              ? 'bg-[#1D232E] border-[#3B82F6] text-[#E8ECF1]'
              : 'bg-[#0D0F12] border-[#252A33] text-[#9BA3B0] hover:text-[#E8ECF1]'
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
          Recurring Only
        </button>
      </div>

      {/* Split Workspace: Signature List + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Grouped Errors Table */}
        <section className="xl:col-span-5 bg-[#13161B] border border-[#252A33] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#161A20] border-b border-[#252A33] flex items-center justify-between text-xs text-[#9BA3B0]">
            <span>Grouped Signatures ({filteredGroups.length})</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleSort('count')}
                className="inline-flex items-center gap-1 hover:text-[#E8ECF1]"
              >
                Freq
                {sortField === 'count' &&
                  (sortDir === 'asc' ? (
                    <ArrowUp className="w-3 h-3" />
                  ) : (
                    <ArrowDown className="w-3 h-3" />
                  ))}
              </button>
              <button
                type="button"
                onClick={() => toggleSort('lastSeen')}
                className="inline-flex items-center gap-1 hover:text-[#E8ECF1]"
              >
                Last Seen
                {sortField === 'lastSeen' &&
                  (sortDir === 'asc' ? (
                    <ArrowUp className="w-3 h-3" />
                  ) : (
                    <ArrowDown className="w-3 h-3" />
                  ))}
              </button>
            </div>
          </div>

          {paginatedGroups.length > 0 ? (
            <>
              <div className="divide-y divide-[#252A33]">
                {paginatedGroups.map((group) => {
                  const isSelected = activeGroup?.id === group.id;
                  const status: ErrorStatus = investigations[group.id]?.status ?? 'Open';
                  const hasNote = Boolean(investigations[group.id]?.note?.trim());

                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => onSelectError(group.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors block ${
                        isSelected ? 'bg-[#1D232E]' : 'hover:bg-[#181C23]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 text-xs">
                          <SeverityText level={group.level} />
                          <span className="text-[#4B5563]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#9BA3B0]">{group.category}</span>
                          <span className="text-[#4B5563]" aria-hidden="true">
                            ·
                          </span>
                          <StatusText status={status} />
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#E8ECF1] shrink-0">
                          {group.count}×
                        </span>
                      </div>

                      <div className="font-mono text-xs text-[#E8ECF1] line-clamp-2 leading-relaxed">
                        {group.normalizedMessage}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280] font-mono tabular-nums">
                        <span>Last: {formatTimestampShort(group.lastSeen)}</span>
                        {group.sampleStackTrace.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#9BA3B0]">
                              <Layers className="w-3 h-3" />
                              Stack trace
                            </span>
                          </>
                        )}
                        {hasNote && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#60A5FA]">Has note</span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="px-4 py-2.5 border-t border-[#252A33] flex items-center justify-between text-xs text-[#9BA3B0]">
                  <span className="font-mono tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="p-1 rounded border border-[#252A33] bg-[#0D0F12] text-[#E8ECF1] disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="p-1 rounded border border-[#252A33] bg-[#0D0F12] text-[#E8ECF1] disabled:opacity-40"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center text-xs text-[#6B7280]">
              No error signatures match the current filter criteria.
            </div>
          )}
        </section>

        {/* Right: Debugging Workspace Inspector */}
        <section className="xl:col-span-7 bg-[#13161B] border border-[#252A33] rounded-lg overflow-hidden">
          {activeGroup ? (
            <div className="divide-y divide-[#252A33]">
              {/* Inspector header */}
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <SeverityText level={activeGroup.level} />
                    <span className="text-[#4B5563]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#E8ECF1] font-medium">{activeGroup.category}</span>
                    <span className="text-[#4B5563]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[#6B7280]">{activeGroup.fingerprint}</span>
                  </div>

                  {/* Status selector buttons */}
                  <div
                    role="group"
                    aria-label="Investigation status"
                    className="inline-flex items-center p-0.5 bg-[#0D0F12] border border-[#252A33] rounded-md"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(st)}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          activeStatus === st
                            ? 'bg-[#1D232E] text-[#E8ECF1]'
                            : 'text-[#9BA3B0] hover:text-[#E8ECF1]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#6B7280] mb-1">
                    Normalized Signature
                  </div>
                  <h2 className="font-mono text-sm font-medium text-[#E8ECF1] leading-relaxed break-words">
                    {activeGroup.normalizedMessage}
                  </h2>
                </div>

                {/* Metadata grid */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">Occurrences</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E8ECF1]">
                      {activeGroup.count}
                      {activeGroup.isRecurring ? ' (Recurring)' : ' (Single)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">First Seen</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#E8ECF1]">
                      {formatTimestampShort(activeGroup.firstSeen)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">Last Seen</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#E8ECF1]">
                      {formatTimestampShort(activeGroup.lastSeen)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#6B7280]">Mean Interval</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#E8ECF1]">
                      {formatDurationMs(activeGroup.avgIntervalMs)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Stack Trace Explorer section */}
              {activeGroup.sampleStackTrace.length > 0 && (
                <div className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#E8ECF1]">
                      Stack Trace Explorer
                    </h3>
                    <span className="text-xs text-[#6B7280]">
                      Application frames highlighted above runtime internals
                    </span>
                  </div>
                  <StackTraceViewer
                    lines={activeGroup.sampleStackTrace}
                    frames={activeGroup.parsedFrames}
                    defaultExpanded
                  />
                </div>
              )}

              {/* Root-Cause Hypotheses (Transparent Rule-Based) */}
              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#E8ECF1]">
                    Root-Cause Hypotheses
                  </h3>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#FBBF24]">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    Rule-based hypotheses, not confirmed diagnoses
                  </span>
                </div>

                <div className="space-y-4">
                  {activeGroup.hypotheses.map((hyp) => (
                    <div
                      key={hyp.id}
                      className="bg-[#0D0F12] border border-[#252A33] rounded-md p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="text-sm font-medium text-[#E8ECF1]">{hyp.title}</div>
                        <div className="text-[11px] font-mono text-[#9BA3B0]">
                          Rule: {hyp.ruleName} · {hyp.confidenceLabel}
                        </div>
                      </div>

                      <div className="text-xs text-[#9BA3B0] leading-relaxed">
                        {hyp.explanation}
                      </div>

                      <div className="text-xs font-mono text-[#6B7280]">
                        Matched signal:{' '}
                        <span className="text-[#E8ECF1]">{hyp.matchedSignal}</span>
                      </div>

                      <div className="pt-1">
                        <div className="text-[11px] font-medium text-[#9BA3B0] mb-1.5">
                          Suggested verification steps
                        </div>
                        <ul className="space-y-1 text-xs text-[#9BA3B0] list-disc pl-4">
                          {hyp.suggestedChecks.map((check) => (
                            <li key={check}>{check}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Personal Investigation Notes (LocalStorage persisted) */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#E8ECF1]">
                    Investigation Notes
                  </h3>
                  {activeInvestigation?.updatedAt && (
                    <span className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                      Updated {formatTimestampShort(activeInvestigation.updatedAt)}
                    </span>
                  )}
                </div>

                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={() => {
                    if (noteDraft !== (activeInvestigation?.note ?? '')) {
                      handleSaveNote();
                    }
                  }}
                  rows={3}
                  placeholder="Record root-cause findings, related PRs, query plans, or mitigation steps. Notes persist locally across browser refreshes..."
                  className="w-full bg-[#0D0F12] border border-[#252A33] rounded-md p-3 text-xs text-[#E8ECF1] placeholder:text-[#4B5563] focus:outline-none focus:border-[#3B82F6] leading-relaxed"
                />

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[#6B7280]">
                    Saved locally in browser storage and included in exported reports.
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors whitespace-nowrap"
                  >
                    {savedNotice ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Saved
                      </>
                    ) : (
                      'Save Note'
                    )}
                  </button>
                </div>
              </div>

              {/* Related Occurrences */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#E8ECF1]">
                    Related Occurrences ({activeGroup.occurrences.length})
                  </h3>
                  <span className="text-xs text-[#6B7280]">
                    Chronological log events matching this fingerprint
                  </span>
                </div>

                <div className="divide-y divide-[#252A33] border border-[#252A33] rounded-md bg-[#0D0F12]">
                  {activeGroup.occurrences.map((occ) => (
                    <div key={occ.id} className="p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#9BA3B0] font-mono tabular-nums">
                        <div className="flex items-center gap-2">
                          <span>Line {occ.lineNumber}</span>
                          <span className="text-[#4B5563]" aria-hidden="true">
                            ·
                          </span>
                          <span>{formatTimestampFull(occ.timestamp)}</span>
                        </div>
                        {occ.source && <span className="text-[#6B7280]">{occ.source}</span>}
                      </div>
                      <div className="font-mono text-[#E8ECF1] break-words">{occ.message}</div>
                      {occ.stackTrace.length > 0 && (
                        <StackTraceViewer
                          lines={occ.stackTrace}
                          frames={occ.parsedFrames}
                          defaultExpanded={false}
                          compact
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-[#6B7280]">
              Select an error signature from the list to inspect its details.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
