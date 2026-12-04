import {
  AnalysisResult,
  DebugReport,
  ErrorStatus,
  ProjectWorkspace,
} from '../types/debugflow';

export function buildDebugReport(
  project: ProjectWorkspace,
  analysis: AnalysisResult
): DebugReport {
  const mostFrequentErrors = analysis.errorGroups.map((group) => {
    const inv = project.investigations[group.id];
    const status: ErrorStatus = inv?.status ?? 'Open';
    const note = inv?.note ?? '';
    return {
      id: group.id,
      level: group.level,
      category: group.category,
      normalizedMessage: group.normalizedMessage,
      sampleMessage: group.sampleMessage,
      count: group.count,
      firstSeen: group.firstSeen,
      lastSeen: group.lastSeen,
      status,
      note,
      hasStackTrace: group.sampleStackTrace.length > 0,
      stackTracePreview: group.sampleStackTrace.slice(0, 8),
      hypotheses: group.hypotheses.map((h) => ({
        title: h.title,
        ruleName: h.ruleName,
        matchedSignal: h.matchedSignal,
        explanation: h.explanation,
        suggestedChecks: h.suggestedChecks,
      })),
    };
  });

  const recurringPatterns = analysis.recurringPatterns.map((g) => ({
    id: g.id,
    normalizedMessage: g.normalizedMessage,
    count: g.count,
    avgIntervalMs: g.avgIntervalMs,
    firstSeen: g.firstSeen,
    lastSeen: g.lastSeen,
  }));

  const detectedSpikes = analysis.spikeBuckets.map((b) => ({
    window: b.label,
    errorCount: b.error,
    warnCount: b.warn,
    totalCount: b.total,
    spikeRatio: b.spikeRatio,
  }));

  const investigationNotes = analysis.errorGroups
    .map((group) => {
      const inv = project.investigations[group.id];
      if (!inv || (!inv.note.trim() && inv.status === 'Open')) return null;
      return {
        errorId: group.id,
        normalizedMessage: group.normalizedMessage,
        status: inv.status,
        note: inv.note.trim(),
        updatedAt: inv.updatedAt,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    generatedAt: new Date().toISOString(),
    projectName: project.name,
    environment: project.environment,
    sourceFileName: project.sourceFileName,
    summary: analysis.summary,
    severityDistribution: {
      ERROR: analysis.summary.errorCount,
      WARN: analysis.summary.warnCount,
      INFO: analysis.summary.infoCount,
      DEBUG: analysis.summary.debugCount,
    },
    categoryBreakdown: analysis.categoryBreakdown,
    mostFrequentErrors,
    recurringPatterns,
    detectedSpikes,
    investigationNotes,
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function reportToCsv(report: DebugReport): string {
  const headers = [
    'Error ID',
    'Severity',
    'Category',
    'Occurrences',
    'Status',
    'First Seen (UTC)',
    'Last Seen (UTC)',
    'Normalized Message',
    'Primary Hypothesis (Rule-Based)',
    'Has Stack Trace',
    'Investigation Note',
  ];

  const rows = report.mostFrequentErrors.map((err) => [
    err.id,
    err.level,
    err.category,
    err.count,
    err.status,
    err.firstSeen ?? '',
    err.lastSeen ?? '',
    err.normalizedMessage,
    err.hypotheses[0]?.title ?? '',
    err.hasStackTrace ? 'Yes' : 'No',
    err.note,
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  return lines.join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatDurationMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${ms} ms`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  if (minutes < 60) return remSec > 0 ? `${minutes}m ${remSec}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  return remMin > 0 ? `${hours}h ${remMin}m` : `${hours}h`;
}

export function formatTimestampShort(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss} UTC`;
}

export function formatTimestampFull(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');
}
