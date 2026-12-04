import { ErrorCategory, RootCauseHypothesis } from '../types/debugflow';

interface HypothesisRule {
  id: string;
  ruleName: string;
  category: ErrorCategory;
  pattern: RegExp;
  title: string;
  explanation: string;
  suggestedChecks: string[];
  confidenceLabel: 'Strong pattern match' | 'Moderate pattern match' | 'Heuristic hint';
}

const HYPOTHESIS_RULES: HypothesisRule[] = [
  {
    id: 'db-pool-exhausted',
    ruleName: 'Database Pool Saturation',
    category: 'Database',
    pattern:
      /(connection pool|too many clients|max_connections|pool exhausted|remaining connection slots|timeout acquiring a connection|knex.*pool|prisma.*pool)/i,
    title: 'Database connection pool exhaustion',
    explanation:
      'Hypothesis: Concurrent requests are holding database connections longer than the pool capacity allows, causing new queries to block until acquisition times out.',
    suggestedChecks: [
      'Inspect long-running or unindexed queries executing during the spike window.',
      'Verify every acquired connection or transaction is released in a finally block.',
      'Compare application pool max size against database max_connections across replicas.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'db-connection-refused',
    ruleName: 'Database Unreachable',
    category: 'Database',
    pattern:
      /(econnrefused.*(5432|3306|27017|6379|postgres|mysql|mongo|redis|db)|postgres.*refused|could not connect to server|database.*unreachable|connection terminated unexpectedly|deadlock detected)/i,
    title: 'Database connectivity or failover interruption',
    explanation:
      'Hypothesis: The application failed to establish or maintain a TCP session to the database server, which typically indicates a restart, failover, network policy block, or wrong host/port.',
    suggestedChecks: [
      'Check database instance health, recent failovers, and security group / VPC rules.',
      'Confirm connection retry backoff and TLS/SSL handshake settings.',
      'Look for preceding OOM kills or maintenance events on the database node.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'upstream-timeout',
    ruleName: 'Upstream Timeout / 504',
    category: 'Network & Timeout',
    pattern:
      /(etimedout|esockettimedout|504\s*gateway\s*timeout|request timed out|socket hang up|aborterror|upstream.*timeout|read timeout|deadline exceeded)/i,
    title: 'Upstream dependency or network timeout',
    explanation:
      'Hypothesis: An outbound HTTP or RPC request did not complete within the configured client timeout. This often stems from upstream latency spikes, missing circuit breakers, or DNS/TLS stalls.',
    suggestedChecks: [
      'Correlate timeout timestamps with third-party status pages or upstream service latency.',
      'Review HTTP client timeout thresholds and ensure idempotent retries use exponential backoff with jitter.',
      'Check keep-alive socket pool limits for outbound requests.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'rate-limit',
    ruleName: 'Rate Limit / 429',
    category: 'Network & Timeout',
    pattern: /(429\s*too many requests|rate limit exceeded|quota exceeded|throttl)/i,
    title: 'Upstream or internal rate limit throttling',
    explanation:
      'Hypothesis: Request volume exceeded an API or gateway rate quota, potentially amplified by aggressive client retries during an error burst.',
    suggestedChecks: [
      'Inspect Retry-After headers and verify retry loops are not creating a retry storm.',
      'Audit whether a single tenant, batch job, or webhook burst drove the spike.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'auth-jwt-expired',
    ruleName: 'JWT / Token Failure',
    category: 'Authentication',
    pattern:
      /(tokenexpirederror|jwt expired|invalid signature|jsonwebtokenerror|invalid token|refresh token.*invalid|401\s*unauthorized|403\s*forbidden|authentication failed|auth.*failed)/i,
    title: 'Expired credentials, token mismatch, or key rotation skew',
    explanation:
      'Hypothesis: Clients are presenting expired tokens, invalid signing keys, or missing authorization headers. Clusters of 401 failures often follow signing key rotation or clock skew.',
    suggestedChecks: [
      'Confirm whether JWKS or JWT signing secrets were rotated recently without dual-key overlap.',
      'Verify token refresh handling on clients and check server NTP clock drift.',
      'Distinguish expected expired-session traffic from broken service-to-service credentials.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'js-null-deref',
    ruleName: 'Null / Undefined Property Access',
    category: 'Runtime & Type',
    pattern:
      /(typeerror:.*cannot read propert|cannot read property|is not a function|is undefined|nullpointerexception|attributeerror:.*nonetype|referenceerror)/i,
    title: 'Unhandled null or undefined value at runtime',
    explanation:
      'Hypothesis: Code attempted to access a property or invoke a method on an undefined or null object—commonly caused by unexpected API payloads, missing schema defaults, or partial database records.',
    suggestedChecks: [
      'Inspect the top application frame in the stack trace to locate the unguarded property access.',
      'Add runtime schema validation (e.g. Zod/TypeScript guards) at the external payload boundary.',
      'Check if a recent schema migration or optional field introduced null values.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'validation-json-parse',
    ruleName: 'Malformed Payload / Parse Error',
    category: 'Validation & Parsing',
    pattern:
      /(syntaxerror:.*json|unexpected token.*json|json\.parse|validation failed|invalid payload|schema mismatch|400\s*bad request|unmarshal)/i,
    title: 'Malformed request body or serialization mismatch',
    explanation:
      'Hypothesis: A parser received non-JSON content (such as an HTML error page or truncated payload) or a client sent fields violating the expected request contract.',
    suggestedChecks: [
      'Log the Content-Type header and HTTP status before calling JSON.parse on upstream responses.',
      'Check recent API contract changes between producers and consumers.',
    ],
    confidenceLabel: 'Moderate pattern match',
  },
  {
    id: 'memory-oom',
    ruleName: 'Memory / Resource Exhaustion',
    category: 'Memory & Resource',
    pattern:
      /(out of memory|heap limit|javascript heap|enomem|emfile|too many open files|allocation failed|oomkill)/i,
    title: 'Heap memory or file descriptor exhaustion',
    explanation:
      'Hypothesis: Process memory usage or open file descriptors hit container or runtime limits, likely from unbounded caches, large buffered payloads, or leaked handles.',
    suggestedChecks: [
      'Capture a heap snapshot or inspect memory RSS trends leading up to the error.',
      'Verify streams and file handles are closed and in-memory caches enforce max size/TTL.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'fs-io-error',
    ruleName: 'File System / Permission Error',
    category: 'File System & I/O',
    pattern: /(enoent|eacces|eperm|enospc|no space left|permission denied|no such file)/i,
    title: 'Missing file path, disk exhaustion, or OS permission denial',
    explanation:
      'Hypothesis: A file read/write operation failed due to an absent path, read-only container filesystem, missing permissions, or full disk volume.',
    suggestedChecks: [
      'Verify mounted volumes, working directory paths, and container user permissions.',
      'Check available disk space and inode usage on the host.',
    ],
    confidenceLabel: 'Strong pattern match',
  },
  {
    id: 'db-slow-query-warn',
    ruleName: 'Database Performance Warning',
    category: 'Database',
    pattern: /(slow query|query exceeded|lock wait|replica lag|redis.*latency|cache miss rate)/i,
    title: 'Degraded database or cache query latency',
    explanation:
      'Hypothesis: Query execution latency crossed warning thresholds, which can be an early leading indicator before connection pool exhaustion occurs.',
    suggestedChecks: [
      'Run EXPLAIN ANALYZE on the flagged query pattern to check for sequential scans.',
      'Monitor cache hit ratio and lock contention during peak traffic.',
    ],
    confidenceLabel: 'Moderate pattern match',
  },
  {
    id: 'network-dns-tls',
    ruleName: 'DNS / TLS / Network Error',
    category: 'Network & Timeout',
    pattern: /(enotfound|econnreset|ehostunreach|cert_has_expired|unable_to_verify_leaf_signature|tls|ssl)/i,
    title: 'DNS resolution, connection reset, or TLS certificate failure',
    explanation:
      'Hypothesis: Network transport failed before an application-level response was received, pointing to DNS misconfiguration, peer reset, or expired TLS certificates.',
    suggestedChecks: [
      'Verify target hostname DNS records and TLS certificate expiration dates.',
      'Inspect load balancer idle timeout mismatches causing ECONNRESET.',
    ],
    confidenceLabel: 'Moderate pattern match',
  },
];

export function classifyAndHypothesize(
  message: string,
  stackTrace: string[]
): {
  category: ErrorCategory;
  hypotheses: RootCauseHypothesis[];
} {
  const combinedText = `${message}\n${stackTrace.join('\n')}`;
  const matched: RootCauseHypothesis[] = [];

  for (const rule of HYPOTHESIS_RULES) {
    const match = combinedText.match(rule.pattern);
    if (match) {
      matched.push({
        id: rule.id,
        ruleName: rule.ruleName,
        category: rule.category,
        title: rule.title,
        explanation: rule.explanation,
        suggestedChecks: rule.suggestedChecks,
        matchedSignal: match[0],
        confidenceLabel: rule.confidenceLabel,
      });
    }
  }

  if (matched.length > 0) {
    return {
      category: matched[0].category,
      hypotheses: matched.slice(0, 3),
    };
  }

  // Fallback category heuristics when no specific rule matches
  let fallbackCategory: ErrorCategory = 'Other';
  if (/\b(sql|db|postgres|mysql|mongo|redis|query|prisma|sequelize)\b/i.test(combinedText)) {
    fallbackCategory = 'Database';
  } else if (/\b(http|fetch|axios|socket|timeout|gateway|upstream|502|503|504)\b/i.test(combinedText)) {
    fallbackCategory = 'Network & Timeout';
  } else if (/\b(auth|token|jwt|oauth|login|session|401|403|permission)\b/i.test(combinedText)) {
    fallbackCategory = 'Authentication';
  } else if (/\b(error|exception|undefined|null|stack|throw)\b/i.test(combinedText)) {
    fallbackCategory = 'Runtime & Type';
  }

  return {
    category: fallbackCategory,
    hypotheses: [
      {
        id: 'generic-heuristic',
        ruleName: 'General Pattern Heuristic',
        category: fallbackCategory,
        title: 'Unclassified recurring application signal',
        explanation:
          'Hypothesis: No specialized signature rule matched this message directly. Review surrounding INFO/WARN entries and any attached stack frames to isolate the triggering input.',
        suggestedChecks: [
          'Inspect timestamps immediately preceding this event in the Log Analyzer.',
          'Check if the error correlates with a specific service source or deployment change.',
        ],
        matchedSignal: fallbackCategory,
        confidenceLabel: 'Heuristic hint',
      },
    ],
  };
}
