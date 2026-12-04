/**
 * Normalizes a log message so duplicate occurrences with differing dynamic parameters
 * (UUIDs, request IDs, IPs, ports, timestamps, durations, numeric IDs) map to the same signature.
 */
export function normalizeLogMessage(message: string): string {
  let normalized = message.trim();

  // Strip leading repeated bracketed request/trace tokens like [req_abc123]
  normalized = normalized.replace(
    /\b(?:req|trace|corr|span|sess|usr|user|ord|order|txn|tx|job|inv|cust|key)[_-][a-zA-Z0-9]{4,}\b/gi,
    '<id>'
  );

  // Replace UUIDs
  normalized = normalized.replace(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
    '<uuid>'
  );

  // Replace ISO timestamps embedded inside messages
  normalized = normalized.replace(
    /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/g,
    '<timestamp>'
  );

  // Replace email addresses
  normalized = normalized.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    '<email>'
  );

  // Replace IPv4 addresses (optionally with port)
  normalized = normalized.replace(
    /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g,
    '<ip>'
  );

  // Replace long hex hashes / tokens (>= 12 hex chars)
  normalized = normalized.replace(/\b0x[0-9a-f]{6,}\b/gi, '<hex>');
  normalized = normalized.replace(/\b[0-9a-f]{16,}\b/gi, '<hash>');

  // Replace key=value dynamic pairs for common transient identifiers and runtime counters
  normalized = normalized.replace(
    /\b(requestId|request_id|traceId|trace_id|correlationId|userId|user_id|orderId|order_id|sessionId|session_id|socketId|pid|port|attempt|retry|latency|duration|elapsed|timeoutMs|waiting|active|queued|pending|rows|count|items|size|offset|total)=([^\s,;\]})]+)/gi,
    '$1=<val>'
  );

  // Replace durations like 15023ms, 30.4s, 450ms
  normalized = normalized.replace(/\b\d+(?:\.\d+)?\s?(?:ms|sec|secs|seconds|s)\b/gi, '<duration>');

  // Replace numeric counts / IDs after common nouns ("user 4921", "port 5432", "attempt 3", "pool 20/20")
  normalized = normalized.replace(
    /\b(user|order|account|tenant|customer|client|worker|shard|partition|attempt|retry|connection|pid|id|line|row)\s*#?\d+\b/gi,
    '$1 <num>'
  );

  // Replace standalone large numbers (>= 4 digits, keeping 3-digit HTTP status codes like 401, 429, 500, 502, 504)
  normalized = normalized.replace(/\b\d{4,}\b/g, '<num>');

  // Collapse multiple whitespace
  normalized = normalized.replace(/\s+/g, ' ').trim();

  return normalized;
}

/**
 * Deterministic 32-bit FNV-1a hash formatted as a short hex fingerprint.
 * Ensures error group IDs stay stable across reloads so LocalStorage notes persist accurately.
 */
export function computeFingerprint(level: string, normalizedMessage: string): string {
  const input = `${level}::${normalizedMessage.toLowerCase()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = hash >>> 0;
  return `err_${unsigned.toString(16).padStart(8, '0')}`;
}
