import { computeFingerprint, normalizeLogMessage } from '../engine/normalizer';
import { DebugFlowStorageState, ProjectWorkspace } from '../types/debugflow';

export const CHECKOUT_API_SAMPLE_LOGS = `2026-12-04T08:00:04.112Z [INFO] [checkout-api] Server listening on port 8080 (env=production, poolMax=20)
2026-12-04T08:01:12.405Z [DEBUG] [checkout-api] Health check passed in 4ms (db=ok, redis=ok)
2026-12-04T08:02:19.832Z [INFO] [checkout-service] Order ord_98412a created for user 4102 (items=3, total=142.50)
2026-12-04T08:04:08.119Z [WARN] [auth-middleware] JWT authentication failed: TokenExpiredError (401 Unauthorized) for req_7a81bc22 user 8921
2026-12-04T08:05:31.540Z [INFO] [checkout-service] Payment intent confirmed for ord_98419f in 214ms
2026-12-04T08:07:45.209Z [WARN] [db-pool] Slow query detected on orders_lookup (duration=1420ms, rows=18402)
2026-12-04T08:09:11.673Z [ERROR] [auth-middleware] Authentication failed: TokenExpiredError (401 Unauthorized) for req_9f12de01 user 4410
2026-12-04T08:11:02.318Z [DEBUG] [pricing-engine] Tax rates refreshed from regional cache in 18ms
2026-12-04T08:13:27.904Z [ERROR] [payment-client] Upstream API request timed out: ETIMEDOUT calling POST https://payments.gateway.internal/v2/charges (duration=15004ms, req_31aa7c10)
    at PaymentClient.chargeCard (src/clients/paymentClient.ts:118:19)
    at async CheckoutService.processPayment (src/services/checkoutService.ts:204:22)
    at async OrderController.submitCheckout (src/controllers/orderController.ts:89:15)
    at async Layer.handle (node_modules/express/lib/router/layer.js:95:5)
2026-12-04T08:14:50.112Z [WARN] [payment-client] Retrying payment charge after upstream timeout (attempt 2, req_31aa7c10)
2026-12-04T08:16:04.488Z [INFO] [checkout-service] Retry succeeded for ord_98441b in 412ms
2026-12-04T08:18:22.711Z [ERROR] [pricing-engine] TypeError: Cannot read properties of undefined (reading 'currency') for req_55bc8021 order 77421
    at PricingEngine.calculateLineTotals (src/services/pricingEngine.ts:74:31)
    at CheckoutService.buildInvoice (src/services/checkoutService.ts:142:27)
    at OrderController.previewCart (src/controllers/orderController.ts:52:18)
    at Layer.handle (node_modules/express/lib/router/layer.js:95:5)
2026-12-04T08:19:40.005Z [WARN] [db-pool] Slow query detected on orders_lookup (duration=2890ms, rows=19104)
2026-12-04T08:20:09.118Z [ERROR] [db-pool] Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=14, req_a102ff11)
    at Pool.acquire (src/db/pool.ts:63:15)
    at OrderRepository.findPendingByUser (src/repositories/orderRepo.ts:91:24)
    at CheckoutService.validateInventory (src/services/checkoutService.ts:168:19)
    at OrderController.submitCheckout (src/controllers/orderController.ts:77:11)
    at processTicksAndRejections (node:internal/process/task_queues:95:5)
2026-12-04T08:20:24.892Z [ERROR] [db-pool] Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=19, req_a102ff89)
    at Pool.acquire (src/db/pool.ts:63:15)
    at OrderRepository.findPendingByUser (src/repositories/orderRepo.ts:91:24)
    at CheckoutService.validateInventory (src/services/checkoutService.ts:168:19)
2026-12-04T08:20:41.330Z [ERROR] [db-pool] PostgreSQL connection failed: ECONNREFUSED 10.24.8.14:5432 while opening replica session (req_a103bc04)
    at TCPConnectWrap.afterConnect (node:net:1595:16)
    at Pool.connectReplica (src/db/pool.ts:104:21)
    at OrderRepository.readAuditTrail (src/repositories/orderRepo.ts:144:17)
2026-12-04T08:21:05.774Z [ERROR] [db-pool] Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=23, req_a104cd12)
2026-12-04T08:21:18.419Z [ERROR] [payment-client] Upstream API request timed out: ETIMEDOUT calling POST https://payments.gateway.internal/v2/charges (duration=15019ms, req_a105de45)
    at PaymentClient.chargeCard (src/clients/paymentClient.ts:118:19)
    at async CheckoutService.processPayment (src/services/checkoutService.ts:204:22)
    at async OrderController.submitCheckout (src/controllers/orderController.ts:89:15)
2026-12-04T08:21:39.002Z [ERROR] [db-pool] Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=26, req_a106ef91)
2026-12-04T08:21:54.610Z [ERROR] [auth-middleware] Authentication failed: TokenExpiredError (401 Unauthorized) for req_b201aa33 user 6120
2026-12-04T08:22:11.203Z [ERROR] [payment-client] Upstream API request timed out: ETIMEDOUT calling POST https://payments.gateway.internal/v2/charges (duration=15041ms, req_b202bb44)
2026-12-04T08:22:28.915Z [ERROR] [db-pool] Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=29, req_b203cc55)
2026-12-04T08:22:47.104Z [ERROR] [pricing-engine] TypeError: Cannot read properties of undefined (reading 'currency') for req_b204dd66 order 77498
    at PricingEngine.calculateLineTotals (src/services/pricingEngine.ts:74:31)
    at CheckoutService.buildInvoice (src/services/checkoutService.ts:142:27)
    at OrderController.previewCart (src/controllers/orderController.ts:52:18)
2026-12-04T08:23:06.519Z [WARN] [api-gateway] Rate limit approaching 429 Too Many Requests threshold for tenant 1042 (window=60s)
2026-12-04T08:23:19.882Z [ERROR] [db-pool] PostgreSQL connection failed: ECONNREFUSED 10.24.8.14:5432 while opening replica session (req_b205ee77)
2026-12-04T08:23:44.019Z [ERROR] [payment-client] Upstream API request timed out: ETIMEDOUT calling POST https://payments.gateway.internal/v2/charges (duration=15008ms, req_b206ff88)
2026-12-04T08:24:12.660Z [ERROR] [db-pool] Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=18, req_b207aa99)
2026-12-04T08:24:38.241Z [WARN] [db-pool] Slow query detected on orders_lookup (duration=3110ms, rows=19210)
{"truncated_telemetry_packet": "incomplete_json_flush
2026-12-04T08:26:15.102Z [INFO] [db-pool] Read replica 10.24.8.14:5432 passed TCP reconnect probe
2026-12-04T08:27:04.442Z [ERROR] [auth-middleware] Authentication failed: TokenExpiredError (401 Unauthorized) for req_c301ab12 user 2190
2026-12-04T08:28:19.775Z [INFO] [checkout-service] Order ord_98501c created for user 3319 (items=1, total=58.00)
2026-12-04T08:29:42.901Z [DEBUG] [payment-client] Circuit breaker transitioned from half-open to closed
2026-12-04T08:31:11.334Z [ERROR] [pricing-engine] TypeError: Cannot read properties of undefined (reading 'currency') for req_c304cd78 order 77531
    at PricingEngine.calculateLineTotals (src/services/pricingEngine.ts:74:31)
    at CheckoutService.buildInvoice (src/services/checkoutService.ts:142:27)
    at OrderController.previewCart (src/controllers/orderController.ts:52:18)
2026-12-04T08:33:05.619Z [WARN] [checkout-api] Validation failed: SyntaxError: Unexpected token '<' in JSON at position 0 while parsing webhook payload
2026-12-04T08:35:20.118Z [INFO] [checkout-service] Order ord_98542d created for user 9912 (items=5, total=310.00)
2026-12-04T08:37:44.890Z [ERROR] [auth-middleware] Authentication failed: TokenExpiredError (401 Unauthorized) for req_d402ef90 user 7781
2026-12-04T08:39:12.004Z [DEBUG] [checkout-api] Active connection pool utilization stabilized at 6/20
2026-12-04T08:41:03.512Z [ERROR] [payment-client] Upstream API request timed out: ETIMEDOUT calling POST https://payments.gateway.internal/v2/charges (duration=15011ms, req_d408gh21)
2026-12-04T08:42:49.220Z [INFO] [checkout-service] Order ord_98588e created for user 5104 (items=2, total=89.99)
2026-12-04T08:44:15.702Z [WARN] [db-pool] Slow query detected on orders_lookup (duration=1680ms, rows=19345)
2026-12-04T08:45:30.110Z [INFO] [checkout-api] Periodic metrics flush completed (duration=12ms)`;

export const AUTH_GATEWAY_JSON_LOGS = [
  {
    timestamp: '2026-12-04T09:00:02.114Z',
    level: 'INFO',
    service: 'auth-gateway',
    message: 'JWKS cache hydrated with 2 active signing keys (kid=key-2026-12)',
  },
  {
    timestamp: '2026-12-04T09:02:18.420Z',
    level: 'DEBUG',
    service: 'auth-gateway',
    message: 'Session lookup cache hit for usr_8120aa in 2ms',
  },
  {
    timestamp: '2026-12-04T09:04:45.901Z',
    level: 'ERROR',
    service: 'auth-gateway',
    message: 'JsonWebTokenError: invalid signature while verifying bearer token (401 Unauthorized, req_801a91c2)',
    stack:
      'JsonWebTokenError: invalid signature\n    at TokenVerifier.verifyAccessToken (src/auth/tokenVerifier.ts:58:15)\n    at AuthMiddleware.requireSession (src/middleware/authMiddleware.ts:34:28)\n    at Layer.handle (node_modules/express/lib/router/layer.js:95:5)',
  },
  {
    timestamp: '2026-12-04T09:06:11.209Z',
    level: 'WARN',
    service: 'redis-session',
    message: 'Redis latency exceeded warning threshold (duration=480ms, command=GET)',
  },
  {
    timestamp: '2026-12-04T09:10:03.512Z',
    level: 'ERROR',
    service: 'auth-gateway',
    message: 'JsonWebTokenError: invalid signature while verifying bearer token (401 Unauthorized, req_802b14d9)',
    stack:
      'JsonWebTokenError: invalid signature\n    at TokenVerifier.verifyAccessToken (src/auth/tokenVerifier.ts:58:15)\n    at AuthMiddleware.requireSession (src/middleware/authMiddleware.ts:34:28)',
  },
  {
    timestamp: '2026-12-04T09:10:42.883Z',
    level: 'ERROR',
    service: 'auth-gateway',
    message: 'JsonWebTokenError: invalid signature while verifying bearer token (401 Unauthorized, req_803c22e1)',
  },
  {
    timestamp: '2026-12-04T09:11:19.044Z',
    level: 'ERROR',
    service: 'redis-session',
    message: 'Upstream API request timed out: 504 Gateway Timeout calling identity provider /oauth/introspect (duration=10012ms, req_804d55f2)',
    stack:
      'TimeoutError: 504 Gateway Timeout\n    at IdentityClient.introspect (src/clients/identityClient.ts:82:13)\n    at async SessionService.refreshGrants (src/services/sessionService.ts:119:18)',
  },
  {
    timestamp: '2026-12-04T09:11:51.670Z',
    level: 'ERROR',
    service: 'auth-gateway',
    message: 'JsonWebTokenError: invalid signature while verifying bearer token (401 Unauthorized, req_805e66a3)',
  },
  {
    timestamp: '2026-12-04T09:12:30.221Z',
    level: 'ERROR',
    service: 'auth-gateway',
    message: 'TypeError: Cannot read properties of null (reading \'roles\') during RBAC policy check (req_806f77b4)',
    stack:
      'TypeError: Cannot read properties of null (reading \'roles\')\n    at PolicyEngine.evaluate (src/rbac/policyEngine.ts:41:24)\n    at AuthMiddleware.requireRole (src/middleware/authMiddleware.ts:76:19)',
  },
  {
    timestamp: '2026-12-04T09:13:08.995Z',
    level: 'WARN',
    service: 'auth-gateway',
    message: 'Rate limit exceeded: 429 Too Many Requests from client 198.51.100.42 on /v1/token',
  },
  {
    timestamp: '2026-12-04T09:16:40.118Z',
    level: 'INFO',
    service: 'auth-gateway',
    message: 'Dual-key JWKS fallback re-enabled for kid=key-2026-11',
  },
  {
    timestamp: '2026-12-04T09:20:05.332Z',
    level: 'INFO',
    service: 'auth-gateway',
    message: 'Token verification error rate returned to baseline',
  },
]
  .map((entry) => JSON.stringify(entry))
  .join('\n');

export function createDefaultProjects(): ProjectWorkspace[] {
  const dbPoolSampleMsg =
    'Database connection pool exhausted: timeout acquiring a connection from pool (max_connections=20, waiting=14, req_a102ff11)';
  const dbPoolFingerprint = computeFingerprint('ERROR', normalizeLogMessage(dbPoolSampleMsg));

  const pricingSampleMsg =
    "TypeError: Cannot read properties of undefined (reading 'currency') for req_55bc8021 order 77421";
  const pricingFingerprint = computeFingerprint('ERROR', normalizeLogMessage(pricingSampleMsg));

  const nowIso = new Date().toISOString();

  return [
    {
      id: 'proj-checkout-prod',
      name: 'Checkout API',
      environment: 'Production',
      rawInput: CHECKOUT_API_SAMPLE_LOGS,
      sourceFileName: 'checkout-api-2026-12-04.log',
      lastAnalyzedAt: nowIso,
      investigations: {
        [dbPoolFingerprint]: {
          status: 'Investigating',
          note: 'Correlates with 08:20 slow query surge on orders_lookup and read-replica reconnect. Checking missing index on orders.user_id and pool release path in OrderRepository.',
          updatedAt: nowIso,
        },
        [pricingFingerprint]: {
          status: 'Open',
          note: 'Triggered when legacy cart payloads omit the currency object. Needs schema fallback in PricingEngine.calculateLineTotals (line 74).',
          updatedAt: nowIso,
        },
      },
    },
    {
      id: 'proj-auth-staging',
      name: 'Auth Gateway',
      environment: 'Staging (NDJSON)',
      rawInput: AUTH_GATEWAY_JSON_LOGS,
      sourceFileName: 'auth-gateway-events.json',
      lastAnalyzedAt: nowIso,
      investigations: {},
    },
  ];
}

export function createDefaultStorageState(): DebugFlowStorageState {
  const projects = createDefaultProjects();
  return {
    version: 1,
    activeProjectId: projects[0].id,
    sidebarCollapsed: false,
    projects,
  };
}
