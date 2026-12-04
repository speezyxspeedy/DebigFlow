import {
  ArrowRight,
  AlertOctagon,
  FileCode2,
  Layers,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AnalysisResult,
  ErrorGroup,
  InvestigationRecord,
  NavigationView,
} from '../types/debugflow';
import { formatDurationMs, formatTimestampShort } from '../engine/exporter';
import { SeverityText, StatusText } from './SeverityText';

interface OverviewViewProps {
  projectName: string;
  environment: string;
  sourceFileName: string | null;
  analysis: AnalysisResult;
  investigations: Record<string, InvestigationRecord>;
  onNavigate: (view: NavigationView) => void;
  onInspectError: (errorId: string) => void;
}

export function OverviewView({
  projectName,
  environment,
  sourceFileName,
  analysis,
  investigations,
  onNavigate,
  onInspectError,
}: OverviewViewProps) {
  const { summary, errorGroups, categoryBreakdown, timeline, spikeBuckets } = analysis;

  if (summary.totalLogs === 0) {
    return (
      <div className="bg-[#13161B] border border-[#252A33] rounded-lg p-10 text-center max-w-2xl mx-auto mt-8">
        <FileCode2 className="w-8 h-8 text-[#6B7280] mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-[#E8ECF1] mb-2">
          No logs analyzed in {projectName}
        </h2>
        <p className="text-sm text-[#9BA3B0] mb-6 leading-relaxed">
          Paste application logs or upload a .log, .txt, or .json file in the Log Analyzer to detect duplicate errors, inspect stack traces, and chart volume spikes.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('analyzer')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors"
        >
          Open Log Analyzer
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const topErrors: ErrorGroup[] = errorGroups.slice(0, 6);
  const resolvedCount = errorGroups.filter(
    (g) => investigations[g.id]?.status === 'Resolved'
  ).length;
  const investigatingCount = errorGroups.filter(
    (g) => investigations[g.id]?.status === 'Investigating'
  ).length;

  const errorRate =
    summary.totalLogs > 0
      ? ((summary.errorCount / summary.totalLogs) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#E8ECF1] tracking-tight">
            {projectName} Overview
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#9BA3B0]">
            <span>{environment}</span>
            {sourceFileName && (
              <>
                <span className="text-[#4B5563]" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono">{sourceFileName}</span>
              </>
            )}
            {summary.timeRangeStart && summary.timeRangeEnd && (
              <>
                <span className="text-[#4B5563]" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums">
                  {formatTimestampShort(summary.timeRangeStart)} – {formatTimestampShort(summary.timeRangeEnd)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('analyzer')}
            className="px-3.5 py-2 text-xs font-medium text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            Edit Raw Logs
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-2 text-xs font-medium text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors whitespace-nowrap"
          >
            Generate Report
          </button>
        </div>
      </div>

      {/* Primary KPI metric strip — single-elevation hairline container */}
      <section
        aria-label="Key analysis metrics"
        className="grid grid-cols-2 lg:grid-cols-4 bg-[#13161B] border border-[#252A33] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#252A33]"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-[#9BA3B0]">Total Parsed Logs</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#E8ECF1]">
            {summary.totalLogs}
          </div>
          <div className="mt-1.5 text-xs text-[#6B7280] font-mono tabular-nums">
            {summary.infoCount} info · {summary.debugCount} debug
            {summary.malformedCount > 0 ? ` · ${summary.malformedCount} malformed` : ''}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#9BA3B0]">Total Errors</div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#F87171]">
              {summary.errorCount}
            </span>
            <span className="font-mono text-xs tabular-nums text-[#9BA3B0]">
              {errorRate}% of logs
            </span>
          </div>
          <div className="mt-1.5 text-xs text-[#6B7280] font-mono tabular-nums">
            {summary.warnCount} warnings · {summary.stackTraceCount} stack traces
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#9BA3B0]">Unique Error Signatures</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#E8ECF1]">
            {summary.uniqueErrorTypes}
          </div>
          <div className="mt-1.5 text-xs text-[#6B7280] font-mono tabular-nums">
            {analysis.recurringPatterns.length} recurring · {summary.uniqueWarningTypes} warning types
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#9BA3B0]">Triage Progress</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#E8ECF1]">
            {investigatingCount + resolvedCount}
            <span className="text-base text-[#6B7280] font-normal"> / {errorGroups.length}</span>
          </div>
          <div className="mt-1.5 text-xs text-[#6B7280] font-mono tabular-nums">
            {investigatingCount} investigating · {resolvedCount} resolved
          </div>
        </div>
      </section>

      {/* Spike notice if any spike windows were detected */}
      {spikeBuckets.length > 0 && (
        <div className="bg-[#13161B] border border-[#252A33] rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <AlertOctagon className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-sm text-[#E8ECF1]">
              Elevated error volume detected in{' '}
              <span className="font-mono tabular-nums font-semibold text-[#F87171]">
                {spikeBuckets.length} {spikeBuckets.length === 1 ? 'window' : 'windows'}
              </span>{' '}
              ({spikeBuckets.map((b) => `${b.label} UTC: ${b.error} errors`).join(', ')}).
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('timeline')}
            className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Inspect timeline
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Charts row: Error volume timeline + Category breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-[#13161B] border border-[#252A33] rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#E8ECF1]">
                Error & Warning Frequency
              </h2>
              <p className="text-xs text-[#9BA3B0] mt-0.5">
                Grouped in {summary.bucketSizeLabel}. Highlighted bars mark elevated error bursts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timeline')}
              className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap"
            >
              Full timeline
            </button>
          </div>

          {timeline.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeline} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="#252A33" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#9BA3B0', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#252A33' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#9BA3B0', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#1A1E25' }}
                    contentStyle={{
                      backgroundColor: '#13161B',
                      border: '1px solid #252A33',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono',
                      color: '#E8ECF1',
                    }}
                  />
                  <Bar dataKey="error" name="Errors" radius={[3, 3, 0, 0]}>
                    {timeline.map((bucket) => (
                      <Cell
                        key={bucket.bucketKey}
                        fill={bucket.isSpike ? '#EF4444' : '#B91C1C'}
                      />
                    ))}
                  </Bar>
                  <Bar dataKey="warn" name="Warnings" fill="#D97706" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-sm text-[#6B7280]">
              No parseable timestamps found in current log entries.
            </div>
          )}
        </section>

        {/* Category breakdown */}
        <section className="bg-[#13161B] border border-[#252A33] rounded-lg p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#E8ECF1]">Error Categories</h2>
            <p className="text-xs text-[#9BA3B0] mt-0.5">
              Rule-based classification across errors and warnings
            </p>
          </div>

          {categoryBreakdown.length > 0 ? (
            <div className="space-y-3.5 flex-1">
              {categoryBreakdown.map((item) => {
                const maxCount = categoryBreakdown[0].count || 1;
                const widthPct = Math.max(8, Math.round((item.count / maxCount) * 100));
                return (
                  <div key={item.category}>
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1.5">
                      <span className="text-[#E8ECF1] font-medium truncate">{item.category}</span>
                      <span className="font-mono tabular-nums text-[#9BA3B0] shrink-0">
                        {item.count} events · {item.uniqueTypes} {item.uniqueTypes === 1 ? 'type' : 'types'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#1A1E25] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3B82F6] rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#6B7280]">
              No error or warning categories detected.
            </div>
          )}
        </section>
      </div>

      {/* Top recurring error signatures table */}
      <section className="bg-[#13161B] border border-[#252A33] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#252A33] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#E8ECF1]">
              Most Frequent Error & Warning Signatures
            </h2>
            <p className="text-xs text-[#9BA3B0] mt-0.5">
              Grouped by normalized message fingerprint. Select any row to inspect stack traces and hypotheses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] inline-flex items-center gap-1 whitespace-nowrap"
          >
            Open Error Explorer
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {topErrors.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#252A33] text-xs font-medium text-[#9BA3B0] bg-[#161A20]">
                  <th className="py-2.5 px-4 w-20">Level</th>
                  <th className="py-2.5 px-4">Normalized Signature</th>
                  <th className="py-2.5 px-4 w-36">Category</th>
                  <th className="py-2.5 px-4 w-24 text-right">Count</th>
                  <th className="py-2.5 px-4 w-28 text-right">Avg Interval</th>
                  <th className="py-2.5 px-4 w-28">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252A33] text-sm">
                {topErrors.map((group) => {
                  const status = investigations[group.id]?.status ?? 'Open';
                  return (
                    <tr
                      key={group.id}
                      onClick={() => onInspectError(group.id)}
                      className="hover:bg-[#1A1E25] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <SeverityText level={group.level} />
                      </td>
                      <td className="py-3 px-4 align-top max-w-md">
                        <div className="font-mono text-xs text-[#E8ECF1] truncate" title={group.normalizedMessage}>
                          {group.normalizedMessage}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[#6B7280]">
                          <span>{group.hypotheses[0]?.title ?? 'Unclassified signal'}</span>
                          {group.sampleStackTrace.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#9BA3B0]">
                                <Layers className="w-3 h-3" />
                                {group.parsedFrames.length} frames
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-[#9BA3B0] whitespace-nowrap">
                        {group.category}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums font-semibold text-[#E8ECF1]">
                        {group.count}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums text-[#9BA3B0]">
                        {formatDurationMs(group.avgIntervalMs)}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusText status={status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-[#6B7280]">
            No ERROR or WARN signatures were detected in this dataset.
          </div>
        )}
      </section>
    </div>
  );
}
