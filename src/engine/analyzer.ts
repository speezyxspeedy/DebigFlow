import {
  AnalysisResult,
  CategoryBreakdownItem,
  ErrorCategory,
  ErrorGroup,
  ParsedLogEntry,
  TimelineBucket,
} from '../types/debugflow';
import { classifyAndHypothesize } from './hypotheses';
import { computeFingerprint } from './normalizer';
import { parseRawLogs } from './parser';

function formatBucketLabel(ms: number, bucketMs: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  if (bucketMs >= 24 * 60 * 60 * 1000) {
    const mon = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${mon}-${day}`;
  }
  if (bucketMs >= 60 * 60 * 1000) {
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${day} ${hh}:00`;
  }
  return `${hh}:${mm}`;
}

function chooseBucketSize(spanMs: number): { bucketMs: number; label: string } {
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;

  if (spanMs <= 20 * MIN) return { bucketMs: 2 * MIN, label: '2-min intervals' };
  if (spanMs <= 90 * MIN) return { bucketMs: 5 * MIN, label: '5-min intervals' };
  if (spanMs <= 6 * HOUR) return { bucketMs: 15 * MIN, label: '15-min intervals' };
  if (spanMs <= 36 * HOUR) return { bucketMs: HOUR, label: '1-hour intervals' };
  return { bucketMs: DAY, label: '1-day intervals' };
}

function buildTimeline(entries: ParsedLogEntry[]): {
  timeline: TimelineBucket[];
  spikeBuckets: TimelineBucket[];
  bucketSizeLabel: string;
} {
  const dated = entries
    .filter((e): e is ParsedLogEntry & { timestampMs: number } => e.timestampMs !== null)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  if (dated.length === 0) {
    return { timeline: [], spikeBuckets: [], bucketSizeLabel: 'No timestamps' };
  }

  const minMs = dated[0].timestampMs;
  const maxMs = dated[dated.length - 1].timestampMs;
  const spanMs = Math.max(maxMs - minMs, 60 * 1000);
  const { bucketMs, label: bucketSizeLabel } = chooseBucketSize(spanMs);

  const startBucket = Math.floor(minMs / bucketMs) * bucketMs;
  const endBucket = Math.floor(maxMs / bucketMs) * bucketMs;

  const bucketMap = new Map<number, TimelineBucket>();
  // Pre-fill contiguous timeline buckets (capped at 60 buckets to stay fast on wide spans)
  const totalBuckets = Math.floor((endBucket - startBucket) / bucketMs) + 1;
  if (totalBuckets <= 60) {
    for (let t = startBucket; t <= endBucket; t += bucketMs) {
      bucketMap.set(t, {
        bucketKey: String(t),
        label: formatBucketLabel(t, bucketMs),
        startMs: t,
        endMs: t + bucketMs,
        total: 0,
        error: 0,
        warn: 0,
        info: 0,
        debug: 0,
        isSpike: false,
        spikeRatio: 0,
      });
    }
  }

  for (const entry of dated) {
    const bStart = Math.floor(entry.timestampMs / bucketMs) * bucketMs;
    let bucket = bucketMap.get(bStart);
    if (!bucket) {
      bucket = {
        bucketKey: String(bStart),
        label: formatBucketLabel(bStart, bucketMs),
        startMs: bStart,
        endMs: bStart + bucketMs,
        total: 0,
        error: 0,
        warn: 0,
        info: 0,
        debug: 0,
        isSpike: false,
        spikeRatio: 0,
      };
      bucketMap.set(bStart, bucket);
    }
    bucket.total += 1;
    if (entry.level === 'ERROR') bucket.error += 1;
    else if (entry.level === 'WARN') bucket.warn += 1;
    else if (entry.level === 'INFO') bucket.info += 1;
    else bucket.debug += 1;
  }

  const timeline = Array.from(bucketMap.values()).sort((a, b) => a.startMs - b.startMs);

  // Detect anomalous error spikes based on actual bucket error distribution
  const errorCounts = timeline.map((b) => b.error);
  const mean = errorCounts.reduce((acc, v) => acc + v, 0) / Math.max(errorCounts.length, 1);
  const variance =
    errorCounts.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) /
    Math.max(errorCounts.length, 1);
  const stdDev = Math.sqrt(variance);

  for (const bucket of timeline) {
    const ratio = mean > 0 ? bucket.error / mean : bucket.error > 0 ? bucket.error : 0;
    bucket.spikeRatio = Number(ratio.toFixed(2));
    // Flag as spike when error volume is meaningfully elevated above baseline
    const statisticalThreshold = Math.max(mean + 1.25 * stdDev, mean * 1.8, 3);
    bucket.isSpike = timeline.length >= 3 && bucket.error >= statisticalThreshold;
  }

  const spikeBuckets = timeline.filter((b) => b.isSpike);
  return { timeline, spikeBuckets, bucketSizeLabel };
}

/**
 * Full local analysis pipeline: parses logs, groups normalized errors/warnings,
 * attaches rule-based hypotheses, calculates recurrence intervals, and detects timeline spikes.
 */
export function analyzeLogs(rawInput: string): AnalysisResult {
  const { entries, malformedLines } = parseRawLogs(rawInput);

  let errorCount = 0;
  let warnCount = 0;
  let infoCount = 0;
  let debugCount = 0;
  let stackTraceCount = 0;

  const groupMap = new Map<string, ParsedLogEntry[]>();

  for (const entry of entries) {
    if (entry.level === 'ERROR') errorCount += 1;
    else if (entry.level === 'WARN') warnCount += 1;
    else if (entry.level === 'INFO') infoCount += 1;
    else debugCount += 1;

    if (entry.stackTrace.length > 0) {
      stackTraceCount += 1;
    }

    if (entry.level === 'ERROR' || entry.level === 'WARN') {
      const fingerprint = computeFingerprint(entry.level, entry.normalizedMessage);
      const list = groupMap.get(fingerprint);
      if (list) list.push(entry);
      else groupMap.set(fingerprint, [entry]);
    }
  }

  const errorGroups: ErrorGroup[] = [];

  for (const [fingerprint, occurrences] of groupMap.entries()) {
    const sortedOcc = [...occurrences].sort((a, b) => {
      if (a.timestampMs !== null && b.timestampMs !== null) {
        return a.timestampMs - b.timestampMs;
      }
      return a.lineNumber - b.lineNumber;
    });

    const first = sortedOcc[0];
    const last = sortedOcc[sortedOcc.length - 1];
    const entryWithStack = sortedOcc.find((o) => o.stackTrace.length > 0) ?? first;

    const { category, hypotheses } = classifyAndHypothesize(
      first.message,
      entryWithStack.stackTrace
    );

    // Calculate mean recurrence interval if multiple timestamped occurrences exist
    const datedMs = sortedOcc
      .map((o) => o.timestampMs)
      .filter((t): t is number => t !== null);
    let avgIntervalMs: number | null = null;
    if (datedMs.length >= 2) {
      const totalSpan = datedMs[datedMs.length - 1] - datedMs[0];
      avgIntervalMs = Math.round(totalSpan / (datedMs.length - 1));
    }

    errorGroups.push({
      id: fingerprint,
      fingerprint,
      normalizedMessage: first.normalizedMessage,
      sampleMessage: first.message,
      level: first.level as 'ERROR' | 'WARN',
      category,
      count: sortedOcc.length,
      firstSeen: first.timestamp,
      lastSeen: last.timestamp,
      firstSeenMs: first.timestampMs,
      lastSeenMs: last.timestampMs,
      occurrences: sortedOcc,
      sampleStackTrace: entryWithStack.stackTrace,
      parsedFrames: entryWithStack.parsedFrames,
      hypotheses,
      isRecurring: sortedOcc.length >= 2,
      avgIntervalMs,
    });
  }

  // Sort by severity (ERROR first) then descending frequency
  errorGroups.sort((a, b) => {
    if (a.level !== b.level) return a.level === 'ERROR' ? -1 : 1;
    if (b.count !== a.count) return b.count - a.count;
    return a.normalizedMessage.localeCompare(b.normalizedMessage);
  });

  const recurringPatterns = errorGroups.filter((g) => g.isRecurring);

  // Build category breakdown (focusing on ERROR & WARN groups)
  const catMap = new Map<ErrorCategory, { count: number; uniqueTypes: number }>();
  for (const group of errorGroups) {
    const existing = catMap.get(group.category) ?? { count: 0, uniqueTypes: 0 };
    existing.count += group.count;
    existing.uniqueTypes += 1;
    catMap.set(group.category, existing);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(catMap.entries())
    .map(([category, stats]) => ({
      category,
      count: stats.count,
      uniqueTypes: stats.uniqueTypes,
    }))
    .sort((a, b) => b.count - a.count);

  const { timeline, spikeBuckets, bucketSizeLabel } = buildTimeline(entries);

  const datedEntries = entries
    .filter((e): e is ParsedLogEntry & { timestamp: string; timestampMs: number } => e.timestampMs !== null)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  const uniqueErrorTypes = errorGroups.filter((g) => g.level === 'ERROR').length;
  const uniqueWarningTypes = errorGroups.filter((g) => g.level === 'WARN').length;

  return {
    entries,
    malformedLines,
    errorGroups,
    recurringPatterns,
    timeline,
    spikeBuckets,
    categoryBreakdown,
    summary: {
      totalLogs: entries.length,
      errorCount,
      warnCount,
      infoCount,
      debugCount,
      uniqueErrorTypes,
      uniqueWarningTypes,
      stackTraceCount,
      malformedCount: malformedLines.length,
      timeRangeStart: datedEntries.length > 0 ? datedEntries[0].timestamp : null,
      timeRangeEnd: datedEntries.length > 0 ? datedEntries[datedEntries.length - 1].timestamp : null,
      topCategory: categoryBreakdown.length > 0 ? categoryBreakdown[0].category : null,
      bucketSizeLabel,
    },
  };
}
