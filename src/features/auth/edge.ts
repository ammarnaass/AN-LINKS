/** Edge-safe authentication, CSP, locale, and session overlay helpers (zero Node crypto/Prisma). */
export { resolveAuthSecret } from "./server/auth-secret";
export { OAUTH_2FA_COOKIE, isSecureCookieEnvironment } from "./server/auth-constants";
export { resolvePostAuthDestination } from "./utils/auth-ui.utils";
export { getEdgeAuthErrorCopy, resolveEdgeLocale } from "./server/edge-locale.helper";
export {
  applyEdgeSecurityHeaders,
  createMaintenanceResponse,
  getEdgeMaintenanceState,
  getEdgeSessionAuthOverlay,
  isInternalOrLocalHost,
  verifyEdge2faProof,
  type EdgeAuthState,
} from "./server/edge-middleware.helper";
export { executeEdgeMiddleware } from "./server/edge-middleware-routing.helper";
