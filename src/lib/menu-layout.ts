import type { LayoutSettings } from "@/types/settings";

/**
 * Whether the main app sidebar should be held collapsed on the billing page: only when the category sidebar
 * layout is on and the admin chose "always collapsed".
 */
export function collapsesNavOnBilling(layout: LayoutSettings): boolean {
  return layout.menuLayout === "sidebar" && layout.billingNavSidebar === "collapsed";
}

/** True for the billing screen (`/billing` and anything below it). */
export function isBillingPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/billing" || pathname.startsWith("/billing/");
}

/**
 * Whether the main sidebar is open. On the billing page with the override on, it follows a temporary state
 * that starts closed on every visit; everywhere else it follows the person's own saved choice.
 */
export function navSidebarOpen(input: { overridden: boolean; userOpen: boolean; billingOpen: boolean }): boolean {
  return input.overridden ? input.billingOpen : input.userOpen;
}

/** Items per category id, for the counts in the category sidebar. */
export function countByCategory(items: ReadonlyArray<{ categoryId: number }>): Map<number, number> {
  const counts = new Map<number, number>();
  for (const item of items) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
  return counts;
}
