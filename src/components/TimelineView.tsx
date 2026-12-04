import { useMemo, useState } from 'react';
import { AlertOctagon, ArrowRight, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatTimestampShort } from '../engine/exporter';
import { AnalysisResult, LogLevel, ParsedLogEntry, TimelineBucket } from '../types/debugflow';
import { SeverityText } from './SeverityText';

interface TimelineViewProps {
  analysis: AnalysisResult;
  onInspectGroupForEntry: (entry: ParsedLogEntry) => void;
  onNavigateToAnalyzer: () => void;
}

type TimeRangePreset = 'all' | 'first-half' | 'second-half' | 'spikes-only';

export function TimelineView({
  analysis,
  onInspectGroupForEntry,
  onNavigateToAnalyzer,
}: TimelineViewProps) {
  const [visibleLevels, setVisibleLevels] = useState<Record<LogLevel, boolean>>({
    ERROR: true,
    WARN: true,
    INFO: false,
    DEBUG: false,
  });
  const [rangePreset, setRangePreset] = useState<TimeRangePreset>('all');
  const [selectedBucketKey, setSelectedBucketKey] = useState<string | null>(null);

  const filteredTimeline = useMemo(() => {
    const all = analysis.timeline;
    if (all.length === 0) return [];
    if (rangePreset === 'first-half') {
      return all.slice(0, Math.max(1, Math.ceil(all.length / 2)));
    }
    if (rangePreset === 'second-half') {
      return all.slice(Math.floor(all.length / 2));
    }
    if (rangePreset === 'spikes-only') {
      const spikes = all.filter((b) => b.isSpike);
      return spikes.length > 0 ? spikes : all;
    }
    return all;
  }, [analysis.timeline, rangePreset]);

  const selectedBucket: TimelineBucket | null = useMemo(() => {
    if (!selectedBucketKey) return null;
    return analysis.timeline.find((b) => b.bucketKey === selectedBucketKey) ?? null;
  }, [analysis.timeline, selectedBucketKey]);

  const matchingEvents = useMemo(() => {
    const allowedStart =
      selectedBucket?.startMs ??
      (filteredTimeline.length > 0 ? filteredTimeline[0].startMs : null);
    const allowedEnd =
      selectedBucket?.endMs ??
      (filteredTimeline.length > 0
        ? filteredTimeline[filteredTimeline.length - 1].endMs
        : null);

    return analysis.entries.filter((entry) => {
      if (!visibleLevels[entry.level]) return false;
      if (entry.timestampMs === null) return false;
      if (allowedStart !== null && entry.timestampMs < allowedStart) return false;
      if (allowedEnd !== null && entry.timestampMs > allowedEnd) return false;
      return true;
    });
  }, [analysis.entries, visibleLevels, selectedBucket, filteredTimeline]);

  const toggleLevel = (lvl: LogLevel) => {
    setVisibleLevels((prev) => {
      const next = { ...prev, [lvl]: !prev[lvl] };
      // Ensure at least one severity remains visible
      if (!next.ERROR && !next.WARN && !next.INFO && !next.DEBUG) {
        return prev;
      }
      return next;
    });
  };

  if (analysis.timeline.length === 0) {
    return (
      <div className="bg-[#13161B] border border-[#252A33] rounded-lg p-10 text-center max-w-2xl mx-auto mt-8">
        <h2 className="text-lg font-semibold text-[#E8ECF1] mb-2">
          No timestamped logs available for timeline analysis
        </h2>
        <p className="text-sm text-[#9BA3B0] mb-6">
          Include ISO-8601 or standard timestamp prefixes in your log entries so DebugFlow can chart frequency trends and detect error spikes.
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#E8ECF1] tracking-tight">
            Error Timeline & Analytics
          </h1>
          <p className="text-sm text-[#9BA3B0] mt-1">
            Interactive log volume over time ({analysis.summary.bucketSizeLabel}) with automated error spike highlighting.
          </p>
        </div>

        <div className="font-mono text-xs tabular-nums text-[#9BA3B0]">
          {formatTimestampShort(analysis.summary.timeRangeStart)} –{' '}
          {formatTimestampShort(analysis.summary.timeRangeEnd)}
        </div>
      </div>

      {/* Controls Bar: Severity & Time Window */}
      <div className="bg-[#13161B] border border-[#252A33] rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#9BA3B0] mr-1">Series:</span>
          {(['ERROR', 'WARN', 'INFO', 'DEBUG'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => toggleLevel(lvl)}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded border transition-colors whitespace-nowrap ${
                visibleLevels[lvl]
                  ? 'bg-[#1D232E] border-[#3B82F6] text-[#E8ECF1]'
                  : 'bg-[#0D0F12] border-[#252A33] text-[#6B7280] hover:text-[#E8ECF1]'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-0.5 bg-[#0D0F12] border border-[#252A33] rounded-md">
          {(
            [
              { id: 'all', label: 'Full Range' },
              { id: 'first-half', label: 'First Half' },
              { id: 'second-half', label: 'Second Half' },
              { id: 'spikes-only', label: `Spikes (${analysis.spikeBuckets.length})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setRangePreset(opt.id);
                setSelectedBucketKey(null);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                rangePreset === opt.id
                  ? 'bg-[#1D232E] text-[#E8ECF1]'
                  : 'text-[#9BA3B0] hover:text-[#E8ECF1]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Interactive Frequency Chart */}
      <section className="bg-[#13161B] border border-[#252A33] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#E8ECF1]">
              Event Volume by Time Bucket
            </h2>
            <p className="text-xs text-[#9BA3B0] mt-0.5">
              Click any bar or spike card below to filter the event log to that exact window.
            </p>
          </div>
          {selectedBucket && (
            <button
              type="button"
              onClick={() => setSelectedBucketKey(null)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#E8ECF1] bg-[#1D232E] border border-[#3B82F6] rounded-md"
            >
              Window: {selectedBucket.label} UTC
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={filteredTimeline}
              margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              onClick={(state) => {
                const label = state?.activeLabel;
                if (typeof label === 'string') {
                  const found = filteredTimeline.find((b) => b.label === label);
                  if (found) {
                    setSelectedBucketKey((prev) =>
                      prev === found.bucketKey ? null : found.bucketKey
                    );
                  }
                }
              }}
            >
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
              <Legend
                wrapperStyle={{ fontSize: '12px', fontFamily: 'JetBrains Mono', paddingTop: '8px' }}
              />
              {visibleLevels.ERROR && (
                <Bar dataKey="error" name="ERROR" radius={[3, 3, 0, 0]} className="cursor-pointer">
                  {filteredTimeline.map((bucket) => (
                    <Cell
                      key={bucket.bucketKey}
                      fill={
                        selectedBucketKey === bucket.bucketKey
                          ? '#F87171'
                          : bucket.isSpike
                            ? '#EF4444'
                            : '#991B1B'
                      }
                    />
                  ))}
                </Bar>
              )}
              {visibleLevels.WARN && (
                <Bar
                  dataKey="warn"
                  name="WARN"
                  fill="#D97706"
                  radius={[3, 3, 0, 0]}
                  className="cursor-pointer"
                />
              )}
              {visibleLevels.INFO && (
                <Bar
                  dataKey="info"
                  name="INFO"
                  fill="#0284C7"
                  radius={[3, 3, 0, 0]}
                  className="cursor-pointer"
                />
              )}
              {visibleLevels.DEBUG && (
                <Bar
                  dataKey="debug"
                  name="DEBUG"
                  fill="#4B5563"
                  radius={[3, 3, 0, 0]}
                  className="cursor-pointer"
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Secondary Analytics Row: Spike Windows + Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Detected Spike Periods */}
        <section className="bg-[#13161B] border border-[#252A33] rounded-lg p-5">
          <h2 className="text-base font-semibold text-[#E8ECF1] mb-1">
            High-Volume Error Spikes
          </h2>
          <p className="text-xs text-[#9BA3B0] mb-4">
            Intervals where ERROR frequency exceeded baseline average by a statistically significant margin.
          </p>

          {analysis.spikeBuckets.length > 0 ? (
            <div className="divide-y divide-[#252A33] border border-[#252A33] rounded-md bg-[#0D0F12]">
              {analysis.spikeBuckets.map((spike) => {
                const isSelected = selectedBucketKey === spike.bucketKey;
                return (
                  <button
                    key={spike.bucketKey}
                    type="button"
                    onClick={() =>
                      setSelectedBucketKey((prev) =>
                        prev === spike.bucketKey ? null : spike.bucketKey
                      )
                    }
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected ? 'bg-[#1D232E]' : 'hover:bg-[#161A20]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AlertOctagon className="w-4 h-4 text-[#F87171] shrink-0" />
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#E8ECF1]">
                          {spike.label} UTC window
                        </div>
                        <div className="text-xs text-[#9BA3B0] font-mono tabular-nums mt-0.5">
                          {spike.error} errors · {spike.warn} warnings · {spike.total} total events
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-semibold tabular-nums text-[#F87171]">
                        {spike.spikeRatio}× avg
                      </div>
                      <div className="text-[11px] text-[#60A5FA]">
                        {isSelected ? 'Selected' : 'Filter'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-6 border border-[#252A33] rounded-md bg-[#0D0F12] text-xs text-[#6B7280]">
              No abnormal error bursts exceeded the spike threshold across the analyzed timeline.
            </div>
          )}
        </section>

        {/* Category Frequency Chart */}
        <section className="bg-[#13161B] border border-[#252A33] rounded-lg p-5">
          <h2 className="text-base font-semibold text-[#E8ECF1] mb-1">
            Error Volume by Category
          </h2>
          <p className="text-xs text-[#9BA3B0] mb-4">
            Total ERROR and WARN occurrences grouped by matched rule category.
          </p>

          {analysis.categoryBreakdown.length > 0 ? (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analysis.categoryBreakdown}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid stroke="#252A33" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#9BA3B0', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#252A33' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={125}
                    tick={{ fill: '#E8ECF1', fontSize: 11 }}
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
                  <Bar dataKey="count" name="Events" fill="#3B82F6" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center text-xs text-[#6B7280]">
              No categorized errors or warnings found.
            </div>
          )}
        </section>
      </div>

      {/* Matching Events in Selected Window */}
      <section className="bg-[#13161B] border border-[#252A33] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#252A33] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E8ECF1]">
              {selectedBucket
                ? `Events in ${selectedBucket.label} UTC Window (${matchingEvents.length})`
                : `Matching Timeline Events (${matchingEvents.length})`}
            </h2>
          </div>
          {selectedBucket && (
            <button
              type="button"
              onClick={() => setSelectedBucketKey(null)}
              className="text-xs text-[#60A5FA] hover:text-[#93C5FD]"
            >
              Show full range
            </button>
          )}
        </div>

        {matchingEvents.length > 0 ? (
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#161A20] border-b border-[#252A33] text-[#9BA3B0]">
                <tr>
                  <th className="py-2.5 px-4 w-32">Timestamp</th>
                  <th className="py-2.5 px-4 w-20">Level</th>
                  <th className="py-2.5 px-4 w-36">Source</th>
                  <th className="py-2.5 px-4">Message</th>
                  <th className="py-2.5 px-4 w-24 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252A33]">
                {matchingEvents.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#1A1E25] transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#9BA3B0] whitespace-nowrap">
                      {formatTimestampShort(entry.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <SeverityText level={entry.level} />
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#9BA3B0] truncate max-w-[140px]">
                      {entry.source ?? '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#E8ECF1] break-words">
                      {entry.message}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {(entry.level === 'ERROR' || entry.level === 'WARN') ? (
                        <button
                          type="button"
                          onClick={() => onInspectGroupForEntry(entry)}
                          className="inline-flex items-center gap-1 text-[#60A5FA] hover:text-[#93C5FD] font-medium"
                        >
                          Inspect
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-[#4B5563]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-[#6B7280]">
            No events match the active severity toggles in this time range.
          </div>
        )}
      </section>
    </div>
  );
}
