import { StackFrame } from '../types/debugflow';

const INTERNAL_PATTERNS = [
  /node_modules\//i,
  /^node:/i,
  /^internal\//i,
  /^\(internal\//i,
  /^java\./i,
  /^sun\./i,
  /^javax\./i,
  /^<anonymous>$/i,
  /site-packages\//i,
];

function isInternalFrame(filePath: string | null, raw: string): boolean {
  const target = filePath ?? raw;
  return INTERNAL_PATTERNS.some((pattern) => pattern.test(target));
}

/**
 * Checks whether a single line looks like a stack trace frame or continuation line.
 */
export function isStackTraceLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  // JavaScript / Node / Java / .NET: "at foo (path:line:col)" or "at path:line:col"
  if (/^at\s+.+/.test(trimmed)) return true;

  // Python traceback lines
  if (/^Traceback \(most recent call last\):/i.test(trimmed)) return true;
  if (/^File\s+"[^"]+",\s+line\s+\d+/.test(trimmed)) return true;

  // Caused by / Suppressed / nested exception lines
  if (/^(Caused by|Suppressed):\s*/i.test(trimmed)) return true;

  // Go stack frames: "path/to/file.go:123 +0x45" or "pkg.Func(...)" preceded by indent
  if (/^\S+\.go:\d+(\s+\+0x[0-9a-f]+)?$/i.test(trimmed)) return true;

  // Indented error type line immediately after a log line (e.g. "    TypeError: Cannot read...")
  if (
    /^\s{2,}(TypeError|ReferenceError|RangeError|SyntaxError|Error|AggregateError|TimeoutError|DatabaseError|TokenExpiredError|JsonWebTokenError|PrismaClientKnownRequestError|AxiosError|FetchError)\b/.test(
      line
    )
  ) {
    return true;
  }

  // Java "... 14 more"
  if (/^\.{3}\s+\d+\s+more$/i.test(trimmed)) return true;

  return false;
}

/**
 * Parses a single raw stack trace line into structured function, file path, line, and column fields.
 */
export function parseStackFrame(rawLine: string): StackFrame {
  const trimmed = rawLine.trim();

  // Pattern 1: Node / V8 / JS: "at FunctionName (file/path.ts:42:17)"
  const jsWithFn = trimmed.match(/^at\s+(?:async\s+)?(.+?)\s+\((.+?):(\d+)(?::(\d+))?\)$/);
  if (jsWithFn) {
    const functionName = jsWithFn[1].trim();
    const filePath = jsWithFn[2].trim();
    const lineNumber = parseInt(jsWithFn[3], 10);
    const columnNumber = jsWithFn[4] ? parseInt(jsWithFn[4], 10) : null;
    return {
      raw: trimmed,
      functionName,
      filePath,
      lineNumber,
      columnNumber,
      isInternal: isInternalFrame(filePath, trimmed),
    };
  }

  // Pattern 2: Node / V8 without function name: "at file/path.ts:42:17"
  const jsPathOnly = trimmed.match(/^at\s+(?:async\s+)?(.+?):(\d+)(?::(\d+))?$/);
  if (jsPathOnly) {
    const filePath = jsPathOnly[1].trim();
    const lineNumber = parseInt(jsPathOnly[2], 10);
    const columnNumber = jsPathOnly[3] ? parseInt(jsPathOnly[3], 10) : null;
    return {
      raw: trimmed,
      functionName: null,
      filePath,
      lineNumber,
      columnNumber,
      isInternal: isInternalFrame(filePath, trimmed),
    };
  }

  // Pattern 3: Python: File "/app/service.py", line 88, in handle_request
  const pyMatch = trimmed.match(/^File\s+"([^"]+)",\s+line\s+(\d+)(?:,\s+in\s+(.+))?$/);
  if (pyMatch) {
    const filePath = pyMatch[1].trim();
    const lineNumber = parseInt(pyMatch[2], 10);
    const functionName = pyMatch[3] ? pyMatch[3].trim() : null;
    return {
      raw: trimmed,
      functionName,
      filePath,
      lineNumber,
      columnNumber: null,
      isInternal: isInternalFrame(filePath, trimmed),
    };
  }

  // Pattern 4: Java: "at com.example.OrderService.create(OrderService.java:142)"
  const javaMatch = trimmed.match(/^at\s+([\w.$<>]+)\(([^:()]+):(\d+)\)$/);
  if (javaMatch) {
    const functionName = javaMatch[1].trim();
    const filePath = javaMatch[2].trim();
    const lineNumber = parseInt(javaMatch[3], 10);
    return {
      raw: trimmed,
      functionName,
      filePath,
      lineNumber,
      columnNumber: null,
      isInternal: isInternalFrame(functionName, trimmed),
    };
  }

  // Pattern 5: Go: "/srv/api/handler.go:94 +0x12a"
  const goMatch = trimmed.match(/^(\S+\.go):(\d+)/);
  if (goMatch) {
    const filePath = goMatch[1].trim();
    const lineNumber = parseInt(goMatch[2], 10);
    return {
      raw: trimmed,
      functionName: null,
      filePath,
      lineNumber,
      columnNumber: null,
      isInternal: isInternalFrame(filePath, trimmed),
    };
  }

  return {
    raw: trimmed,
    functionName: null,
    filePath: null,
    lineNumber: null,
    columnNumber: null,
    isInternal: isInternalFrame(null, trimmed),
  };
}

export function parseStackTrace(lines: string[]): StackFrame[] {
  return lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(parseStackFrame);
}
