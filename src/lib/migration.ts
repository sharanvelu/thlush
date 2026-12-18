/**
 * Thlush has moved to Tabwise. This decides what the proxy does with each request now that the old site is
 * retired. Pure, so it can be tested; `src/proxy.ts` applies it before sign-in and permissions.
 *
 * - Customer site (every path, feedback links included): permanent redirect to the Tabwise customer page.
 * - POS pages (sign-in included): permanent redirect to the `/moved` notice, which links to Tabwise POS and
 *   forwards there after a few seconds.
 * - POS API (`/api/auth` and `/api/health` included): `410 Gone`, since a fetch call cannot follow a notice.
 *
 * The old pages, routes and data stay in the codebase untouched, so removing this rule brings the site back.
 */
import type { HostRoute } from "@/lib/host-routing";

/** Where staff go: the Tabwise POS home page. */
export const TABWISE_POS_URL = "https://thlush.tabwise.org";
/** Where customers go, from any customer link (menu, feedback, ...). */
export const TABWISE_CUSTOMER_URL = "https://cst.tabwise.org/thlush/rs-puram";
/** The notice page on the POS domain. */
export const MOVED_PATH = "/moved";
/** Seconds the notice waits before sending staff to Tabwise on its own. */
export const MOVED_REDIRECT_SECONDS = 10;

export const MOVED_API_MESSAGE = `Thlush has moved to Tabwise. Use ${TABWISE_POS_URL} instead.`;

export type MigrationRoute =
  /** Permanent (308) redirect to an absolute URL or a same-site path. */
  | { kind: "redirect"; to: string }
  /** `410 Gone` with a JSON message. */
  | { kind: "gone" }
  /** Serve the request as it is: the notice page and the files it needs. */
  | { kind: "pass" };

const isUnder = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Served as they are on the POS domain: the notice itself and the tab icon it shows. */
const POS_OPEN_PATHS = [MOVED_PATH, "/brand-icon"];

export function migrationRoute(route: HostRoute, pathname: string): MigrationRoute {
  // Unknown hosts keep their empty 404.
  if (route.kind === "not-found") return { kind: "pass" };

  // Customer domain (rewrite) or customer pages opened at /c (customer-direct): all go to Tabwise.
  if (route.kind === "rewrite" || route.kind === "customer-direct") {
    return { kind: "redirect", to: TABWISE_CUSTOMER_URL };
  }

  if (POS_OPEN_PATHS.some((p) => isUnder(pathname, p))) return { kind: "pass" };
  if (isUnder(pathname, "/api")) return { kind: "gone" };
  return { kind: "redirect", to: MOVED_PATH };
}
