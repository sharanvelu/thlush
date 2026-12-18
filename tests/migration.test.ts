import { describe, expect, it } from "vitest";
import { routeForHost } from "@/lib/host-routing";
import { MOVED_PATH, TABWISE_CUSTOMER_URL, migrationRoute } from "@/lib/migration";

const both = { pos: "pos.shop.in", customer: "order.shop.in" };
const decide = (host: string | null, path: string, config: Parameters<typeof routeForHost>[2] = both) =>
  migrationRoute(routeForHost(host, path, config), path);

const toCustomer = { kind: "redirect", to: TABWISE_CUSTOMER_URL };
const toNotice = { kind: "redirect", to: MOVED_PATH };

describe("migrationRoute", () => {
  it("sends every customer-domain path to the Tabwise customer page", () => {
    for (const path of ["/", "/menu", "/feedback/abc123", "/api/menu/1/image", "/brand-icon"]) {
      expect(decide("order.shop.in", path)).toEqual(toCustomer);
    }
  });

  it("sends customer pages opened directly at /c to Tabwise too", () => {
    const local = { allowDirectCustomer: true };
    expect(decide("localhost", "/c/menu", local)).toEqual(toCustomer);
    expect(decide("localhost", "/c/feedback/abc123", local)).toEqual(toCustomer);
  });

  it("sends every POS page, sign-in included, to the notice", () => {
    for (const path of ["/", "/billing", "/bills/42", "/login", "/admin/settings", "/receipt/1"]) {
      expect(decide("pos.shop.in", path)).toEqual(toNotice);
    }
  });

  it("serves the notice and the icon it shows", () => {
    expect(decide("pos.shop.in", MOVED_PATH)).toEqual({ kind: "pass" });
    expect(decide("pos.shop.in", "/brand-icon")).toEqual({ kind: "pass" });
  });

  it("answers every POS API route, auth and health included, with 410", () => {
    for (const path of ["/api/bills", "/api/auth/signin", "/api/auth/callback/sentrix", "/api/health"]) {
      expect(decide("pos.shop.in", path)).toEqual({ kind: "gone" });
    }
  });

  it("leaves unknown hosts on their 404", () => {
    expect(decide("evil.example", "/billing")).toEqual({ kind: "pass" });
  });

  it("does not mistake look-alike paths for the open ones", () => {
    expect(decide("pos.shop.in", "/movedx")).toEqual(toNotice);
    expect(decide("pos.shop.in", "/apix")).toEqual(toNotice);
  });
});
