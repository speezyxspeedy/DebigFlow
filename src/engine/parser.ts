import { LogLevel, MalformedLine, ParsedLogEntry } from '../types/debugflow';
import { normalizeLogMessage } from './normalizer';
import { isStackTraceLine, parseStackTrace } from './stackTraceParser';

export interface ParseResult {
  entries: ParsedLogEntry[];
  malformedLines: MalformedLine[];
}

function normalizeLevel(rawLevel: unknown): LogLevel | null {
  if (typeof rawLevel === 'number') {
    if (rawLevel >= 50) return 'ERROR';
    if (rawLevel >= 40) return 'WARN';
    if (rawLevel >= 30) return 'INFO';
    return 'DEBUG';
  }
  if (typeof rawLevel !== 'string') return null;
  const upper = rawLevel.trim().toUpperCase();
  if (['ERROR', 'ERR', 'FATAL', 'CRITICAL', 'CRIT', 'SEVERE', 'PANIC', 'ALERT', 'EMERG'].includes(upper)) {
    return 'ERROR';
  }
  if (['WARN', 'WARNING', 'WRN'].includes(upper)) {
    return 'WARN';
  }
  if (['INFO', 'INF', 'NOTICE', 'LOG'].includes(upper)) {
    return 'INFO';
  }
  if (['DEBUG', 'DBG', 'TRACE', 'VERBOSE', 'FINEST', 'SILLY'].includes(upper)) {
    return 'DEBUG';
  }
  return null;
}

function parseTimestampValue(rawTs: unknown): { iso: string | null; ms: number | null } {
  if (rawTs === null || rawTs === undefined) return { iso: null, ms: null };

  if (typeof rawTs === 'number' && Number.isFinite(rawTs)) {
    // Handle unix seconds vs milliseconds
    const ms = rawTs < 1e12 ? rawTs * 1000 : rawTs;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return { iso: d.toISOString(), ms: d.getTime() };
    }
    return { iso: null, ms: null };
  }

  if (typeof rawTs === 'string') {
    const cleaned = rawTs.trim().replace(',', '.');
    if (!cleaned) return { iso: null, ms: null };
    const normalized = cleaned.includes('T') ? cleaned : cleaned.replace(' ', 'T');
    const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`;
    const parsed = Date.parse(withZone);
    if (!Number.isNaN(parsed)) {
      return { iso: new Date(parsed).toISOString(), ms: parsed };
    }
    const direct = Date.parse(cleaned);
    if (!Number.isNaN(direct)) {
      return { iso: new Date(direct).toISOString(), ms: direct };
    }
  }

  return { iso: null, ms: null };
}

function extractEntryFromJsonObject(
  obj: Record<string, unknown>,
  lineNumber: number,
  raw: string
): ParsedLogEntry | null {
  const tsCandidate =
    obj.timestamp ?? obj.time ?? obj.ts ?? obj['@timestamp'] ?? obj.date ?? obj.datetime;
  const levelCandidate = obj.level ?? obj.severity ?? obj.lvl ?? obj.logLevel ?? obj.status;
  const msgCandidate =
    obj.message ?? obj.msg ?? obj.error ?? obj.err ?? obj.summary ?? obj.event ?? obj.text;
  const sourceCandidate =
    obj.service ?? obj.source ?? obj.logger ?? obj.component ?? obj.module ?? obj.name;
  const stackCandidate =
    obj.stack ??
    obj.stackTrace ??
    obj.stack_trace ??
    obj.trace ??
    (typeof obj.err === 'object' && obj.err !== null ? (obj.err as Record<string, unknown>).stack : undefined);

  let message = '';
  if (typeof msgCandidate === 'string') {
    message = msgCandidate.trim();
  } else if (typeof msgCandidate === 'object' && msgCandidate !== null) {
    const errObj = msgCandidate as Record<string, unknown>;
    message = String(errObj.message ?? JSON.stringify(errObj));
  }

  if (!message && !levelCandidate && !tsCandidate) {
    return null;
  }

  const level = normalizeLevel(levelCandidate) ?? inferLevelFromMessage(message) ?? 'INFO';
  const { iso, ms } = parseTimestampValue(tsCandidate);

  let stackLines: string[] = [];
  if (typeof stackCandidate === 'string') {
    stackLines = stackCandidate
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
  } else if (Array.isArray(stackCandidate)) {
    stackLines = stackCandidate.map((l) => String(l).trim()).filter(Boolean);
  }

  // If message itself contains multi-line stack frames, split them cleanly
  if (message.includes('\n')) {
    const parts = message.split(/\r?\n/);
    message = parts[0].trim();
    const extraStack = parts.slice(1).map((l) => l.trim()).filter(Boolean);
    if (extraStack.length > 0) {
      stackLines = [...extraStack, ...stackLines];
    }
  }

  const finalMessage = message || '(Empty JSON log message)';
  const normalizedMessage = normalizeLogMessage(finalMessage);

  return {
    id: `log_${lineNumber}_${Math.abs(ms ?? lineNumber)}`,
    lineNumber,
    timestamp: iso,
    timestampMs: ms,
    level,
    source: typeof sourceCandidate === 'string' && sourceCandidate.trim() ? sourceCandidate.trim() : null,
    message: finalMessage,
    normalizedMessage,
    raw,
    stackTrace: stackLines,
    parsedFrames: parseStackTrace(stackLines),
    metadata: obj,
  };
}

function inferLevelFromMessage(message: string): LogLevel | null {
  if (/\b(exception|typeerror|referenceerror|syntaxerror|fatal|econnrefused|etimedout|504|500|failed|crash)\b/i.test(message)) {
    return 'ERROR';
  }
  if (/\b(warn|warning|deprecated|slow query|retrying|rate limit|429)\b/i.test(message)) {
    return 'WARN';
  }
  if (/\b(debug|trace)\b/i.test(message)) {
    return 'DEBUG';
  }
  return null;
}

// Regex matching common structured text logs:
// 1) "2026-12-04T08:12:33.421Z [ERROR] [checkout-service] Message..."
// 2) "2026-12-04 08:12:33,421 ERROR checkout-service: Message..."
// 3) "[2026-12-04 08:12:33] WARN (auth): Message..."
const TEXT_LOG_WITH_TS =
  /^\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d{1,6})?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s*[-|:]?\s*\[?(ERROR|ERR|FATAL|CRITICAL|CRIT|WARN|WARNING|INFO|DEBUG|DBG|TRACE)\]?\s*(?:\[([^\]]+)\]|\(([^)]+)\)|([a-zA-Z0-9_.-]+):)?\s*[-:]?\s*(.*)$/i;

// Fallback: level without timestamp, e.g. "[ERROR] Payment failed" or "WARN: Slow query"
const TEXT_LOG_LEVEL_ONLY =
  /^\[?(ERROR|ERR|FATAL|CRITICAL|WARN|WARNING|INFO|DEBUG|TRACE)\]?[:\s-]+(?:\[([^\]]+)\]\s*)?(.*)$/i;

// Fallback: timestamp without explicit level
const TEXT_LOG_TS_ONLY =
  /^\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d{1,6})?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s+(.+)$/;

/**
 * Parses raw log text (plain text `.log`/`.txt`, JSON array, or NDJSON) completely locally in the browser.
 */
export function parseRawLogs(rawInput: string): ParseResult {
  const trimmedAll = rawInput.trim();
  if (!trimmedAll) {
    return { entries: [], malformedLines: [] };
  }

  // Case 1: Whole-document JSON array or wrapper object ({ logs: [...] } / { events: [...] })
  if (trimmedAll.startsWith('[') || (trimmedAll.startsWith('{') && !trimmedAll.includes('\n{'))) {
    try {
      const parsed = JSON.parse(trimmedAll);
      let list: unknown[] | null = null;
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        if (Array.isArray(record.logs)) list = record.logs;
        else if (Array.isArray(record.events)) list = record.events;
        else if (Array.isArray(record.entries)) list = record.entries;
        else if (Array.isArray(record.records)) list = record.records;
        else list = [record];
      }

      if (list) {
        const entries: ParsedLogEntry[] = [];
        const malformedLines: MalformedLine[] = [];
        list.forEach((item, idx) => {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const entry = extractEntryFromJsonObject(
              item as Record<string, unknown>,
              idx + 1,
              JSON.stringify(item)
            );
            if (entry) {
              entries.push(entry);
            } else {
              malformedLines.push({
                lineNumber: idx + 1,
                raw: JSON.stringify(item).slice(0, 180),
                reason: 'JSON object missing recognizable log fields (message, level, or timestamp).',
              });
            }
          } else {
            malformedLines.push({
              lineNumber: idx + 1,
              raw: String(item).slice(0, 180),
              reason: 'Expected a JSON log object.',
            });
          }
        });
        return { entries, malformedLines };
      }
    } catch {
      // Fall through to line-by-line parser (handles NDJSON or broken JSON gracefully)
    }
  }

  // Case 2: Line-by-line parsing (plain text logs + NDJSON + multi-line stack traces)
  const lines = rawInput.split(/\r?\n/);
  const entries: ParsedLogEntry[] = [];
  const malformedLines: MalformedLine[] = [];
  let currentEntry: ParsedLogEntry | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    const lineNumber = i + 1;

    if (!trimmed) continue;

    // Try NDJSON line first
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsedObj = JSON.parse(trimmed);
        if (parsedObj && typeof parsedObj === 'object' && !Array.isArray(parsedObj)) {
          const entry = extractEntryFromJsonObject(
            parsedObj as Record<string, unknown>,
            lineNumber,
            rawLine
          );
          if (entry) {
            entries.push(entry);
            currentEntry = entry;
            continue;
          }
        }
      } catch {
        malformedLines.push({
          lineNumber,
          raw: trimmed.slice(0, 220),
          reason: 'Malformed JSON log line (failed JSON.parse).',
        });
        currentEntry = null;
        continue;
      }
    }

    // Check if this line is a stack trace continuation attached to the previous entry
    if (currentEntry && isStackTraceLine(rawLine)) {
      currentEntry.stackTrace.push(trimmed);
      currentEntry.raw = `${currentEntry.raw}\n${rawLine}`;
      continue;
    }

    // Standard timestamp + level text log
    const tsLevelMatch = trimmed.match(TEXT_LOG_WITH_TS);
    if (tsLevelMatch) {
      const { iso, ms } = parseTimestampValue(tsLevelMatch[1]);
      const level = normalizeLevel(tsLevelMatch[2]) ?? 'INFO';
      const source = (tsLevelMatch[3] || tsLevelMatch[4] || tsLevelMatch[5] || '').trim() || null;
      const message = (tsLevelMatch[6] || '').trim() || '(No message)';
      const entry: ParsedLogEntry = {
        id: `log_${lineNumber}_${entries.length}`,
        lineNumber,
        timestamp: iso,
        timestampMs: ms,
        level,
        source,
        message,
        normalizedMessage: normalizeLogMessage(message),
        raw: rawLine,
        stackTrace: [],
        parsedFrames: [],
      };
      entries.push(entry);
      currentEntry = entry;
      continue;
    }

    // Level-only log line
    const levelOnlyMatch = trimmed.match(TEXT_LOG_LEVEL_ONLY);
    if (levelOnlyMatch && levelOnlyMatch[3].trim().length > 0) {
      const level = normalizeLevel(levelOnlyMatch[1]) ?? 'INFO';
      const source = levelOnlyMatch[2]?.trim() || null;
      const message = levelOnlyMatch[3].trim();
      const entry: ParsedLogEntry = {
        id: `log_${lineNumber}_${entries.length}`,
        lineNumber,
        timestamp: null,
        timestampMs: null,
        level,
        source,
        message,
        normalizedMessage: normalizeLogMessage(message),
        raw: rawLine,
        stackTrace: [],
        parsedFrames: [],
      };
      entries.push(entry);
      currentEntry = entry;
      continue;
    }

    // Timestamp-only log line
    const tsOnlyMatch = trimmed.match(TEXT_LOG_TS_ONLY);
    if (tsOnlyMatch) {
      const { iso, ms } = parseTimestampValue(tsOnlyMatch[1]);
      if (iso) {
        const message = tsOnlyMatch[2].trim();
        const level = inferLevelFromMessage(message) ?? 'INFO';
        const entry: ParsedLogEntry = {
          id: `log_${lineNumber}_${entries.length}`,
          lineNumber,
          timestamp: iso,
          timestampMs: ms,
          level,
          source: null,
          message,
          normalizedMessage: normalizeLogMessage(message),
          raw: rawLine,
          stackTrace: [],
          parsedFrames: [],
        };
        entries.push(entry);
        currentEntry = entry;
        continue;
      }
    }

    // Unrecognized / malformed line
    const looksTruncatedJson = trimmed.startsWith('{') || trimmed.startsWith('[');
    malformedLines.push({
      lineNumber,
      raw: trimmed.slice(0, 220),
      reason: looksTruncatedJson
        ? 'Truncated or invalid JSON structure.'
        : 'Missing recognizable timestamp, severity level, or stack frame syntax.',
    });
    currentEntry = null;
  }

  // Finalize parsed stack frames for all entries that accumulated stack trace lines
  for (const entry of entries) {
    if (entry.stackTrace.length > 0) {
      entry.parsedFrames = parseStackTrace(entry.stackTrace);
    }
  }

  return { entries, malformedLines };
}
