import { useMemo, useState } from 'react';
import { Check, Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  buildDebugReport,
  formatDurationMs,
  formatTimestampFull,
  reportToCsv,
  triggerFileDownload,
} from '../engine/exporter';
import { AnalysisResult, ProjectWorkspace } from '../types/debugflow';
import { SeverityText, StatusText } from './SeverityText';

interface DebugReportViewProps {
  project: ProjectWorkspace;
  analysis: AnalysisResult;
  onNavigateToAnalyzer: () => void;
}

export function DebugReportView({
  project,
  analysis,
  onNavigateToAnalyzer,
}: DebugReportViewProps) {
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const report = useMemo(
    () => buildDebugReport(project, analysis),
    [project, analysis]
  );

  const slug = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleExportJson = () => {
    const filename = `debugflow-report-${slug || 'workspace'}-${dateStamp}.json`;
    triggerFileDownload(
      filename,
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8'
    );
    setExportFeedback(`Downloaded ${filename}`);
    window.setTimeout(() => setExportFeedback(null), 2600);
  };

  const handleExportCsv = () => {
    const filename = `debugflow-report-${slug || 'workspace'}-${dateStamp}.csv`;
    const csv = reportToCsv(report);
    triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
    setExportFeedback(`Downloaded ${filename}`);
    window.setTimeout(() => setExportFeedback(null), 2600);
  };

  const handlePrint = () => {
    window.print();
  };

  if (analysis.summary.totalLogs === 0) {
    return (
      <div className="bg-[#13161B] border border-[#252A33] rounded-lg p-10 text-center max-w-2xl mx-auto mt-8">
        <h2 className="text-lg font-semibold text-[#E8ECF1] mb-2">
          No analysis data to generate a report
        </h2>
        <p className="text-sm text-[#9BA3B0] mb-6">
          Analyze application logs first to compile an exportable JSON, CSV, and print-ready debugging report.
        </p>
        <button
          type="button"
          onClick={onNavigateToAnalyzer}
          className="px-4 py-2 text-sm font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors"
        >
          Open Log Analyzer
        </button>
      </div>
    );
  }

  const stackTraceErrors = analysis.errorGroups.filter(
    (g) => g.sampleStackTrace.length > 0
  );

  return (
    <div className="space-y-6">
      {/* Action Header (hidden when printing) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#E8ECF1] tracking-tight">
            Debug Report
          </h1>
          <p className="text-sm text-[#9BA3B0] mt-1">
            Structured engineering incident summary ready for JSON export, CSV export, or print / PDF archiving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {exportFeedback && (
        <div className="no-print bg-[#13161B] border border-[#252A33] rounded-md px-4 py-2.5 flex items-center gap-2 text-xs text-[#4ADE80]">
          <Check className="w-4 h-4 shrink-0" />
          <span className="font-mono">{exportFeedback}</span>
        </div>
      )}

      {/* Printable Report Document */}
      <article className="bg-[#13161B] border border-[#252A33] rounded-lg divide-y divide-[#252A33] print-surface">
        {/* 1. Document Header & Analysis Summary */}
        <section className="p-6 space-y-5 print-break-avoid">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-[#9BA3B0] print-muted">
                DebugFlow Incident Analysis Report
              </div>
              <h2 className="text-xl font-bold text-[#E8ECF1] mt-1">
                {report.projectName} — {report.environment}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#9BA3B0] font-mono print-muted">
                <span>Generated {formatTimestampFull(report.generatedAt)}</span>
                {report.sourceFileName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Source: {report.sourceFileName}</span>
                  </>
                )}
              </div>
            </div>

            {report.summary.timeRangeStart && report.summary.timeRangeEnd && (
              <div className="text-xs font-mono tabular-nums text-[#9BA3B0] sm:text-right print-muted">
                <div>Log Window</div>
                <div className="text-[#E8ECF1] mt-0.5">
                  {formatTimestampFull(report.summary.timeRangeStart)}
                </div>
                <div>to {formatTimestampFull(report.summary.timeRangeEnd)}</div>
              </div>
            )}
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-[#252A33]">
            <div>
              <dt className="text-xs text-[#9BA3B0] print-muted">Total Parsed Logs</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {report.summary.totalLogs}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#9BA3B0] print-muted">Errors / Warnings</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                <span className="text-[#F87171]">{report.summary.errorCount}</span>
                <span className="text-[#6B7280] font-normal"> / </span>
                <span className="text-[#FBBF24]">{report.summary.warnCount}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#9BA3B0] print-muted">Unique Error Types</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {report.summary.uniqueErrorTypes}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#9BA3B0] print-muted">Detected Spikes</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {report.detectedSpikes.length}
              </dd>
            </div>
          </dl>
        </section>

        {/* 2. Error & Severity Distribution */}
        <section className="p-6 space-y-4 print-break-avoid">
          <h3 className="text-base font-semibold">01. Error & Severity Distribution</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="text-xs font-medium text-[#9BA3B0] mb-2 print-muted">
                Log Level Breakdown
              </div>
              <table className="w-full text-xs border-collapse">
                <tbody className="divide-y divide-[#252A33]">
                  {(['ERROR', 'WARN', 'INFO', 'DEBUG'] as const).map((lvl) => {
                    const count = report.severityDistribution[lvl];
                    const pct =
                      report.summary.totalLogs > 0
                        ? ((count / report.summary.totalLogs) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <tr key={lvl}>
                        <td className="py-2 pr-3">
                          <SeverityText level={lvl} />
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          {count}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums text-[#9BA3B0] print-muted">
                          {pct}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div>
              <div className="text-xs font-medium text-[#9BA3B0] mb-2 print-muted">
                Category Distribution (Errors & Warnings)
              </div>
              {report.categoryBreakdown.length > 0 ? (
                <table className="w-full text-xs border-collapse">
                  <tbody className="divide-y divide-[#252A33]">
                    {report.categoryBreakdown.map((cat) => (
                      <tr key={cat.category}>
                        <td className="py-2 pr-3 font-medium">{cat.category}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {cat.count} events
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums text-[#9BA3B0] print-muted">
                          {cat.uniqueTypes} unique
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-[#6B7280]">No errors or warnings recorded.</p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Most Frequent Errors */}
        <section className="p-6 space-y-4">
          <h3 className="text-base font-semibold">02. Most Frequent Errors & Warnings</h3>
          {report.mostFrequentErrors.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#252A33] text-[#9BA3B0] print-muted">
                    <th className="py-2 pr-3">Level</th>
                    <th className="py-2 px-3">Normalized Signature</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 text-right">Count</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252A33]">
                  {report.mostFrequentErrors.map((err) => (
                    <tr key={err.id}>
                      <td className="py-2.5 pr-3 align-top">
                        <SeverityText level={err.level} />
                      </td>
                      <td className="py-2.5 px-3 align-top font-mono break-words max-w-md">
                        {err.normalizedMessage}
                      </td>
                      <td className="py-2.5 px-3 align-top whitespace-nowrap text-[#9BA3B0] print-muted">
                        {err.category}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums font-semibold">
                        {err.count}
                      </td>
                      <td className="py-2.5 pl-3 align-top">
                        <StatusText status={err.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">No errors or warnings found.</p>
          )}
        </section>

        {/* 4. Recurring Patterns & Spikes */}
        <section className="p-6 space-y-4 print-break-avoid">
          <h3 className="text-base font-semibold">03. Recurring Patterns & Volume Spikes</h3>

          {report.recurringPatterns.length > 0 ? (
            <div className="space-y-2.5">
              {report.recurringPatterns.map((pat) => (
                <div
                  key={pat.id}
                  className="p-3 rounded-md bg-[#0D0F12] border border-[#252A33] print-code"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono font-medium break-words">
                      {pat.normalizedMessage}
                    </span>
                    <span className="font-mono tabular-nums text-[#F87171] shrink-0">
                      {pat.count}× · avg interval {formatDurationMs(pat.avgIntervalMs)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA3B0] print-muted">
                    First: {formatTimestampFull(pat.firstSeen)} · Last:{' '}
                    {formatTimestampFull(pat.lastSeen)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">
              No recurring duplicate error patterns were identified in this log set.
            </p>
          )}

          {report.detectedSpikes.length > 0 && (
            <div className="pt-2">
              <div className="text-xs font-medium text-[#9BA3B0] mb-2 print-muted">
                Elevated Error Burst Windows
              </div>
              <ul className="space-y-1 text-xs font-mono tabular-nums">
                {report.detectedSpikes.map((spike) => (
                  <li key={spike.window}>
                    {spike.window} UTC — {spike.errorCount} errors, {spike.warnCount} warnings (
                    {spike.spikeRatio}× baseline error average)
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 5. Root-Cause Hypotheses */}
        <section className="p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold">04. Root-Cause Hypotheses</h3>
            <span className="text-xs text-[#FBBF24] print-muted">
              Transparent rule-based hypotheses, not confirmed diagnoses
            </span>
          </div>

          <div className="space-y-3">
            {report.mostFrequentErrors.slice(0, 6).map((err) => {
              const primary = err.hypotheses[0];
              if (!primary) return null;
              return (
                <div
                  key={err.id}
                  className="p-4 rounded-md bg-[#0D0F12] border border-[#252A33] space-y-1.5 print-code print-break-avoid"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">{primary.title}</span>
                    <span className="text-[11px] font-mono text-[#9BA3B0] print-muted">
                      Rule: {primary.ruleName} · Signal: {primary.matchedSignal}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[#9BA3B0] print-muted break-words">
                    Signature ({err.count}×): {err.normalizedMessage}
                  </div>
                  <p className="text-xs leading-relaxed pt-1">{primary.explanation}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Stack Trace Details */}
        <section className="p-6 space-y-4">
          <h3 className="text-base font-semibold">
            05. Captured Stack Traces ({stackTraceErrors.length})
          </h3>
          {stackTraceErrors.length > 0 ? (
            <div className="space-y-4">
              {stackTraceErrors.map((group) => (
                <div key={group.id} className="space-y-1.5 print-break-avoid">
                  <div className="text-xs font-mono font-medium break-words">
                    [{group.level}] {group.sampleMessage}
                  </div>
                  <pre className="p-3 rounded-md bg-[#0D0F12] border border-[#252A33] font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre-wrap print-code">
                    {group.sampleStackTrace.join('\n')}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">
              No multi-line stack traces were present in the analyzed logs.
            </p>
          )}
        </section>

        {/* 7. Investigation Notes */}
        <section className="p-6 space-y-4 print-break-avoid">
          <h3 className="text-base font-semibold">
            06. Investigation Notes & Triage Status ({report.investigationNotes.length})
          </h3>
          {report.investigationNotes.length > 0 ? (
            <div className="space-y-3">
              {report.investigationNotes.map((item) => (
                <div
                  key={item.errorId}
                  className="p-4 rounded-md bg-[#0D0F12] border border-[#252A33] space-y-1.5 print-code"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <StatusText status={item.status} />
                    <span className="font-mono tabular-nums text-[#9BA3B0] print-muted">
                      Updated {formatTimestampFull(item.updatedAt)}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-[#9BA3B0] print-muted break-words">
                    {item.normalizedMessage}
                  </div>
                  {item.note && (
                    <p className="text-xs leading-relaxed pt-1 whitespace-pre-wrap">
                      {item.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">
              No investigation notes have been recorded yet. Add notes or update statuses in the Error Explorer to include them here.
            </p>
          )}
        </section>
      </article>
    </div>
  );
}
