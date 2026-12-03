import type { ReactNode } from "react";
import { AppSidebar, type Brand } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { ThemeSync } from "@/components/theme/theme-sync";
import { NavSidebarProvider } from "@/components/layout/nav-sidebar-provider";
import { SidebarInset } from "@/components/ui/sidebar";
import type { LowStockAlerts } from "@/services/StockService";
import type { SessionUser } from "@/types/user";

interface AppShellProps {
  user: SessionUser;
  defaultSidebarOpen: boolean;
  /** Hold the main sidebar collapsed on the billing page (the category sidebar layout's option). */
  collapseSidebarOnBilling: boolean;
  brand: Brand;
  features: { inventory: boolean };
  alerts: LowStockAlerts | null;
  children: ReactNode;
}

/** Sidebar + top bar + content area. On phones the sidebar becomes a drawer. */
export function AppShell({
  user,
  defaultSidebarOpen,
  collapseSidebarOnBilling,
  brand,
  features,
  alerts,
  children,
}: AppShellProps) {
  return (
    <NavSidebarProvider defaultOpen={defaultSidebarOpen} collapseOnBilling={collapseSidebarOnBilling}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>
      {user.themePreference ? <ThemeSync preference={user.themePreference} /> : null}
      <AppSidebar user={user} brand={brand} features={features} />
      <SidebarInset>
        <TopBar user={user} features={features} alerts={alerts} />
        <main id="main-content" className="flex-1 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </SidebarInset>
    </NavSidebarProvider>
  );
}
