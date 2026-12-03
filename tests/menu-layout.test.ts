import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/config";
import { collapsesNavOnBilling, countByCategory, isBillingPath, navSidebarOpen } from "@/lib/menu-layout";
import { settingsSchemas } from "@/lib/validation/settings";

describe("layout settings", () => {
  it("defaults to the grouped layout with the main sidebar left alone", () => {
    expect(defaultSettings.layout).toEqual({ menuLayout: "grouped", billingNavSidebar: "default" });
  });

  it("accepts only the known values, and both fields are required", () => {
    const schema = settingsSchemas.layout;
    expect(schema.safeParse({ menuLayout: "sidebar", billingNavSidebar: "collapsed" }).success).toBe(true);
    expect(schema.safeParse({ menuLayout: "tabs", billingNavSidebar: "default" }).success).toBe(false);
    expect(schema.safeParse({ menuLayout: "sidebar", billingNavSidebar: "hidden" }).success).toBe(false);
    expect(schema.safeParse({ menuLayout: "sidebar" }).success).toBe(false);
  });
});

describe("collapsesNavOnBilling", () => {
  it("is on only for the sidebar layout with the collapsed choice", () => {
    expect(collapsesNavOnBilling({ menuLayout: "sidebar", billingNavSidebar: "collapsed" })).toBe(true);
    expect(collapsesNavOnBilling({ menuLayout: "sidebar", billingNavSidebar: "default" })).toBe(false);
    // The choice is kept while the grouped layout is used, but has no effect.
    expect(collapsesNavOnBilling({ menuLayout: "grouped", billingNavSidebar: "collapsed" })).toBe(false);
  });
});

describe("isBillingPath", () => {
  it("matches the billing page and below, nothing else", () => {
    expect(isBillingPath("/billing")).toBe(true);
    expect(isBillingPath("/billing/held")).toBe(true);
    expect(isBillingPath("/bills")).toBe(false);
    expect(isBillingPath("/billing-report")).toBe(false);
    expect(isBillingPath("/")).toBe(false);
    expect(isBillingPath(null)).toBe(false);
  });
});

describe("navSidebarOpen", () => {
  it("follows the temporary billing state while overridden, and the saved choice otherwise", () => {
    expect(navSidebarOpen({ overridden: true, userOpen: true, billingOpen: false })).toBe(false);
    expect(navSidebarOpen({ overridden: true, userOpen: false, billingOpen: true })).toBe(true);
    expect(navSidebarOpen({ overridden: false, userOpen: true, billingOpen: false })).toBe(true);
    expect(navSidebarOpen({ overridden: false, userOpen: false, billingOpen: true })).toBe(false);
  });
});

describe("countByCategory", () => {
  it("counts items per category", () => {
    const counts = countByCategory([{ categoryId: 1 }, { categoryId: 2 }, { categoryId: 1 }]);
    expect(counts.get(1)).toBe(2);
    expect(counts.get(2)).toBe(1);
    expect(counts.get(3)).toBeUndefined();
  });
});
