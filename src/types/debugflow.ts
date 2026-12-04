export type LogLevel = 'ERROR' | 'WARN' | 'INFO' | 'DEBUG';

export type ErrorStatus = 'Open' | 'Investigating' | 'Resolved' | 'Ignored';

export type ErrorCategory =
  | 'Database'
  | 'Network & Timeout'
  | 'Authentication'
  | 'Runtime & Type'
  | 'Memory & Resource'
  | 'Validation & Parsing'
  | 'File System & I/O'
  | 'Other';

export type NavigationView =
  | 'overview'
  | 'analyzer'
  | 'explorer'
  | 'timeline'
  | 'reports';

export interface StackFrame {
  raw: string;
  functionName: string | null;
  filePath: string | null;
  lineNumber: number | null;
  columnNumber: number | null;
  isInternal: boolean;
}

export interface ParsedLogEntry {
  id: string;
  lineNumber: number;
  timestamp: string | null;
  timestampMs: number | null;
  level: LogLevel;
  source: string | null;
  message: string;
  normalizedMessage: string;
  raw: string;
  stackTrace: string[];
  parsedFrames: StackFrame[];
  metadata?: Record<string, unknown>;
}

export interface MalformedLine {
  lineNumber: number;
  raw: string;
  reason: string;
}

export interface RootCauseHypothesis {
  id: string;
  ruleName: string;
  category: ErrorCategory;
  title: string;
  explanation: string;
  suggestedChecks: string[];
  matchedSignal: string;
  confidenceLabel: 'Strong pattern match' | 'Moderate pattern match' | 'Heuristic hint';
}

export interface ErrorGroup {
  id: string;
  fingerprint: string;
  normalizedMessage: string;
  sampleMessage: string;
  level: 'ERROR' | 'WARN';
  category: ErrorCategory;
  count: number;
  firstSeen: string | null;
  lastSeen: string | null;
  firstSeenMs: number | null;
  lastSeenMs: number | null;
  occurrences: ParsedLogEntry[];
  sampleStackTrace: string[];
  parsedFrames: StackFrame[];
  hypotheses: RootCauseHypothesis[];
  isRecurring: boolean;
  avgIntervalMs: number | null;
}

export interface TimelineBucket {
  bucketKey: string;
  label: string;
  startMs: number;
  endMs: number;
  total: number;
  error: number;
  warn: number;
  info: number;
  debug: number;
  isSpike: boolean;
  spikeRatio: number;
}

export interface CategoryBreakdownItem {
  category: ErrorCategory;
  count: number;
  uniqueTypes: number;
}

export interface AnalysisSummary {
  totalLogs: number;
  errorCount: number;
  warnCount: number;
  infoCount: number;
  debugCount: number;
  uniqueErrorTypes: number;
  uniqueWarningTypes: number;
  stackTraceCount: number;
  malformedCount: number;
  timeRangeStart: string | null;
  timeRangeEnd: string | null;
  topCategory: ErrorCategory | null;
  bucketSizeLabel: string;
}

export interface AnalysisResult {
  entries: ParsedLogEntry[];
  malformedLines: MalformedLine[];
  errorGroups: ErrorGroup[];
  recurringPatterns: ErrorGroup[];
  timeline: TimelineBucket[];
  spikeBuckets: TimelineBucket[];
  summary: AnalysisSummary;
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface InvestigationRecord {
  status: ErrorStatus;
  note: string;
  updatedAt: string;
}

export interface ProjectWorkspace {
  id: string;
  name: string;
  environment: string;
  rawInput: string;
  sourceFileName: string | null;
  lastAnalyzedAt: string | null;
  investigations: Record<string, InvestigationRecord>;
}

export interface DebugFlowStorageState {
  version: number;
  activeProjectId: string;
  sidebarCollapsed: boolean;
  projects: ProjectWorkspace[];
}

export interface DebugReport {
  generatedAt: string;
  projectName: string;
  environment: string;
  sourceFileName: string | null;
  summary: AnalysisSummary;
  severityDistribution: Record<LogLevel, number>;
  categoryBreakdown: CategoryBreakdownItem[];
  mostFrequentErrors: Array<{
    id: string;
    level: 'ERROR' | 'WARN';
    category: ErrorCategory;
    normalizedMessage: string;
    sampleMessage: string;
    count: number;
    firstSeen: string | null;
    lastSeen: string | null;
    status: ErrorStatus;
    note: string;
    hasStackTrace: boolean;
    stackTracePreview: string[];
    hypotheses: Array<{
      title: string;
      ruleName: string;
      matchedSignal: string;
      explanation: string;
      suggestedChecks: string[];
    }>;
  }>;
  recurringPatterns: Array<{
    id: string;
    normalizedMessage: string;
    count: number;
    avgIntervalMs: number | null;
    firstSeen: string | null;
    lastSeen: string | null;
  }>;
  detectedSpikes: Array<{
    window: string;
    errorCount: number;
    warnCount: number;
    totalCount: number;
    spikeRatio: number;
  }>;
  investigationNotes: Array<{
    errorId: string;
    normalizedMessage: string;
    status: ErrorStatus;
    note: string;
    updatedAt: string;
  }>;
}
