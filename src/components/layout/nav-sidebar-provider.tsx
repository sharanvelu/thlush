"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { isBillingPath, navSidebarOpen } from "@/lib/menu-layout";

// Same cookie and lifetime as shadcn's sidebar (src/components/ui/sidebar.tsx), which writes it on every toggle.
const SIDEBAR_COOKIE = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

interface NavSidebarProviderProps {
  /** The person's saved choice, read from the cookie on the server. */
  defaultOpen: boolean;
  /** Hold the main sidebar collapsed on the billing page (Settings → Appearance → Menu layout). */
  collapseOnBilling: boolean;
  children: ReactNode;
}

/**
 * The main sidebar's open state. Normally it is the person's saved choice. With `collapseOnBilling`, the billing
 * page opens with the sidebar folded to its icons; it can still be expanded there for a while, folds again on
 * the next visit, and never replaces the saved choice the other pages use.
 *
 * The pathname is known while rendering on the server too, so the billing page never flashes an expanded sidebar.
 */
export function NavSidebarProvider({ defaultOpen, collapseOnBilling, children }: NavSidebarProviderProps) {
  const pathname = usePathname();
  const overridden = collapseOnBilling && isBillingPath(pathname);

  const [userOpen, setUserOpen] = useState(defaultOpen);
  const [billingOpen, setBillingOpen] = useState(false);

  // Fold it again each time the billing page is entered.
  const [wasOverridden, setWasOverridden] = useState(overridden);
  if (overridden !== wasOverridden) {
    setWasOverridden(overridden);
    if (overridden) setBillingOpen(false);
  }

  // The shadcn provider saves every toggle to the cookie, including ones made on the billing page.
  // Put the saved choice back so the override stays temporary.
  useEffect(() => {
    if (!overridden) return;
    document.cookie = `${SIDEBAR_COOKIE}=${userOpen}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
  }, [overridden, userOpen, billingOpen]);

  return (
    <SidebarProvider
      open={navSidebarOpen({ overridden, userOpen, billingOpen })}
      onOpenChange={overridden ? setBillingOpen : setUserOpen}
    >
      {children}
    </SidebarProvider>
  );
}
