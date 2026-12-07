import { describe, expect, it } from "vitest";
import {
  buildMenuJson,
  looksLikeJson,
  planMenuJsonImport,
  type ExistingMenu,
  type MenuJsonExportCategory,
  type MenuJsonExportItem,
} from "@/services/menu-json";

const category = (over: Partial<MenuJsonExportCategory>): MenuJsonExportCategory => ({
  id: 1,
  name: "Coffee",
  description: null,
  status: "active",
  sortOrder: 0,
  color: null,
  icon: null,
  ...over,
});

const item = (over: Partial<MenuJsonExportItem>): MenuJsonExportItem => ({
  categoryId: 1,
  name: "Latte",
  description: null,
  price: "120.00",
  sgst: "2.50",
  cgst: "2.50",
  currency: "INR",
  status: "active",
  sku: null,
  isVeg: true,
  variants: [],
  addons: [],
  trackStock: false,
  unit: "pcs",
  reorderLevel: "0.000",
  costPrice: "0.00",
  packagingCharge: "0.00",
  ...over,
});

const file = (categories: unknown[]) => JSON.stringify({ format: "thlush-menu", version: 1, categories });
const empty: ExistingMenu = { categories: [], items: [] };
const defaults = { sgst: "2.5", cgst: "2.5" };

describe("buildMenuJson", () => {
  const categories = [
    category({ id: 1, name: "Coffee", sortOrder: 1 }),
    category({ id: 2, name: "Breakfast", sortOrder: 0 }),
    category({ id: 3, name: "Empty", sortOrder: 2 }),
  ];
  const items = [
    item({ categoryId: 1, name: "mocha", variants: [{ name: "Large", priceDelta: "30.00" }] }),
    item({ categoryId: 1, name: "Americano", addons: [{ name: "Extra shot", price: "40.00" }] }),
    item({ categoryId: 2, name: "Idli" }),
  ];

  it("orders categories by sort order and items A to Z with matching sort order", () => {
    const json = buildMenuJson(categories, items, { includeEmpty: true, now: new Date("2026-01-01T00:00:00Z") });
    expect(json.format).toBe("thlush-menu");
    expect(json.version).toBe(1);
    expect(json.exportedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(json.categories.map((c) => [c.name, c.sortOrder])).toEqual([
      ["Breakfast", 0],
      ["Coffee", 1],
      ["Empty", 2],
    ]);
    expect(json.categories[1]?.items.map((i) => [i.name, i.sortOrder])).toEqual([
      ["Americano", 0],
      ["mocha", 1],
    ]);
    expect(json.categories[1]?.items[1]?.variants).toEqual([{ name: "Large", priceDelta: "30.00" }]);
    expect(json.categories[1]?.items[0]?.addons).toEqual([{ name: "Extra shot", price: "40.00" }]);
  });

  it("drops empty categories when the export is filtered", () => {
    const json = buildMenuJson(categories, items, { includeEmpty: false });
    expect(json.categories.map((c) => c.name)).toEqual(["Breakfast", "Coffee"]);
  });

  it("never leaks ids, stock on hand or image columns", () => {
    const row = { ...item({}), id: 9, stockQty: "4.000", externalImage: "https://x", hasStoredImage: true };
    const json = buildMenuJson([category({ id: 1 })], [row], { includeEmpty: true });
    const exported = json.categories[0]?.items[0] ?? {};
    expect(Object.keys(exported)).not.toContain("id");
    expect(Object.keys(exported)).not.toContain("stockQty");
    expect(Object.keys(exported)).not.toContain("externalImage");
    expect(Object.keys(exported)).not.toContain("categoryId");
    expect(Object.keys(json.categories[0] ?? {})).not.toContain("id");
  });

  it("round-trips through the importer", () => {
    const json = buildMenuJson(categories, items, { includeEmpty: true });
    const plan = planMenuJsonImport(JSON.stringify(json), empty, defaults);
    expect(plan.errors).toEqual([]);
    expect(plan.categories.map((c) => [c.values.name, c.values.sortOrder])).toEqual([
      ["Breakfast", 0],
      ["Coffee", 1],
      ["Empty", 2],
    ]);
    expect(plan.items).toHaveLength(3);
    expect(plan.items.find((i) => i.values.name === "mocha")?.values.variants).toEqual([
      { name: "Large", priceDelta: "30.00" },
    ]);
  });
});

describe("looksLikeJson", () => {
  it("tells JSON from CSV, ignoring a BOM and leading space", () => {
    expect(looksLikeJson('﻿  {"format":"thlush-menu"}')).toBe(true);
    expect(looksLikeJson("Name,Category,Price\r\n")).toBe(false);
  });
});

describe("planMenuJsonImport", () => {
  it("rejects files that are not JSON or not a Thlush menu", () => {
    expect(() => planMenuJsonImport("{nope", empty, defaults)).toThrow("not valid JSON");
    expect(() =>
      planMenuJsonImport(JSON.stringify({ format: "other", version: 1, categories: [] }), empty, defaults),
    ).toThrow('"format" must be "thlush-menu"');
    expect(() =>
      planMenuJsonImport(JSON.stringify({ format: "thlush-menu", version: 2, categories: [] }), empty, defaults),
    ).toThrow('"version" must be 1');
  });

  it("accepts amounts written as numbers and fills tax defaults for new items", () => {
    const plan = planMenuJsonImport(
      file([{ name: "Tea", items: [{ name: "Chai", price: 20, addons: [{ name: "Ginger", price: 5 }] }] }]),
      empty,
      defaults,
    );
    expect(plan.errors).toEqual([]);
    expect(plan.items[0]?.values).toMatchObject({
      price: "20",
      sgst: "2.5",
      cgst: "2.5",
      addons: [{ name: "Ginger", price: "5" }],
    });
  });

  it("leaves out fields the file does not set, so updates keep them", () => {
    const existing: ExistingMenu = {
      categories: [{ id: 7, name: "Tea", sortOrder: 3 }],
      items: [{ id: 70, name: "Chai", categoryId: 7, sku: null }],
    };
    const plan = planMenuJsonImport(
      file([{ name: "tea", items: [{ name: "chai", price: "25" }] }]),
      existing,
      defaults,
    );
    expect(plan.errors).toEqual([]);
    expect(plan.categories[0]?.existingId).toBe(7);
    expect(Object.entries(plan.categories[0]?.values ?? {}).filter(([, v]) => v !== undefined)).toEqual([
      ["name", "tea"],
    ]);
    expect(plan.items[0]?.existingId).toBe(70);
    expect(Object.entries(plan.items[0]?.values ?? {}).filter(([, v]) => v !== undefined)).toEqual([
      ["name", "chai"],
      ["price", "25"],
    ]);
  });

  it("clears a description or emptiable list when the file sets it empty", () => {
    const plan = planMenuJsonImport(
      file([{ name: "Tea", items: [{ name: "Chai", price: "25", description: "", variants: [], isVeg: null }] }]),
      empty,
      defaults,
    );
    expect(plan.items[0]?.values).toMatchObject({ description: null, variants: [], isVeg: null });
  });

  it("matches an item by SKU even when it moves category", () => {
    const existing: ExistingMenu = {
      categories: [{ id: 1, name: "Old", sortOrder: 0 }],
      items: [{ id: 5, name: "Latte", categoryId: 1, sku: "LAT-1" }],
    };
    const plan = planMenuJsonImport(
      file([{ name: "New", items: [{ name: "Latte", price: "100", sku: "lat-1" }] }]),
      existing,
      defaults,
    );
    expect(plan.items[0]).toMatchObject({ existingId: 5, categoryKey: "new" });
    expect(plan.categories[0]?.existingId).toBeNull();
  });

  it("reports problems with where they are", () => {
    const plan = planMenuJsonImport(
      file([
        {
          name: "Coffee",
          items: [
            { name: "Latte", price: "abc" },
            { name: "Mocha", price: "100", sku: "X" },
            { name: "mocha", price: "100" },
            { price: "10" },
            { name: "Flat white", price: "90", variants: [{ name: "", priceDelta: "1" }] },
          ],
        },
        { name: "Tea", items: [{ name: "Chai", price: "20", sku: "x" }] },
        { name: "coffee", items: [] },
        { name: "", items: [] },
      ]),
      empty,
      defaults,
    );
    expect(plan.errors).toEqual([
      { location: '"Coffee" > "Latte"', message: "price: Price must be a number like 120 or 120.50" },
      { location: '"Coffee" > "mocha"', message: "This item appears more than once in the category." },
      { location: '"Coffee" > item 4', message: expect.stringContaining("name") },
      { location: '"Coffee" > "Flat white"', message: "variants.0.name: Variant name is required" },
      { location: '"Tea" > "Chai"', message: 'SKU "x" is also used by "Coffee" > "Mocha".' },
      { location: '"coffee"', message: "This category appears more than once in the file." },
      { location: "Category 4", message: "name: Name is required" },
    ]);
  });

  it("refuses two file items that match the same existing item", () => {
    const existing: ExistingMenu = {
      categories: [{ id: 1, name: "Coffee", sortOrder: 0 }],
      items: [{ id: 5, name: "Latte", categoryId: 1, sku: "LAT" }],
    };
    const plan = planMenuJsonImport(
      file([
        {
          name: "Coffee",
          items: [
            { name: "Latte", price: "100" },
            { name: "Renamed latte", price: "100", sku: "LAT" },
          ],
        },
      ]),
      existing,
      defaults,
    );
    expect(plan.errors).toEqual([
      { location: '"Coffee" > "Renamed latte"', message: 'Matches the same existing item as "Coffee" > "Latte".' },
    ]);
  });
});
