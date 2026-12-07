/**
 * JSON menu files: building an export and planning an import. Pure, so it is unit tested without a database;
 * `MenuService` loads the rows and writes the plan.
 */
import type { MenuAddon, MenuVariant } from "@/db/schema";
import type { EntityStatus } from "@/lib/validation/common";
import {
  MENU_JSON_FORMAT,
  MENU_JSON_VERSION,
  menuJsonCategorySchema,
  menuJsonFileSchema,
  menuJsonItemSchema,
  type MenuJsonItem,
} from "@/lib/validation/menu";
import type { CategoryPatch } from "@/lib/validation/category";

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export interface MenuJsonExportCategory {
  id: number;
  name: string;
  description: string | null;
  status: EntityStatus;
  sortOrder: number;
  color: string | null;
  icon: string | null;
}

export interface MenuJsonExportItem {
  categoryId: number;
  name: string;
  description: string | null;
  price: string;
  sgst: string;
  cgst: string;
  currency: string;
  status: EntityStatus;
  sku: string | null;
  isVeg: boolean | null;
  variants: MenuVariant[];
  addons: MenuAddon[];
  trackStock: boolean;
  unit: string;
  reorderLevel: string;
  costPrice: string;
  packagingCharge: string;
}

export interface MenuJsonFile {
  format: typeof MENU_JSON_FORMAT;
  version: typeof MENU_JSON_VERSION;
  exportedAt: string;
  categories: Array<
    Omit<MenuJsonExportCategory, "id"> & {
      items: Array<Omit<MenuJsonExportItem, "categoryId"> & { sortOrder: number }>;
    }
  >;
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.name.localeCompare(b.name);

/**
 * The export document. Categories come in POS tab order, items A to Z within their category. With
 * `includeEmpty`, categories without items are kept, so an unfiltered export round-trips the whole menu.
 */
export function buildMenuJson(
  categories: MenuJsonExportCategory[],
  items: MenuJsonExportItem[],
  options: { includeEmpty: boolean; now?: Date },
): MenuJsonFile {
  const itemsByCategory = new Map<number, MenuJsonExportItem[]>();
  for (const item of items) {
    const list = itemsByCategory.get(item.categoryId) ?? [];
    list.push(item);
    itemsByCategory.set(item.categoryId, list);
  }
  const ordered = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || byName(a, b));
  return {
    format: MENU_JSON_FORMAT,
    version: MENU_JSON_VERSION,
    exportedAt: (options.now ?? new Date()).toISOString(),
    categories: ordered
      .filter((c) => options.includeEmpty || itemsByCategory.has(c.id))
      // Fields are listed one by one so database-only columns (ids, stock on hand, images) never leak in.
      .map((c) => ({
        name: c.name,
        description: c.description,
        status: c.status,
        sortOrder: c.sortOrder,
        color: c.color,
        icon: c.icon,
        items: [...(itemsByCategory.get(c.id) ?? [])].sort(byName).map((i, index) => ({
          name: i.name,
          description: i.description,
          price: i.price,
          sgst: i.sgst,
          cgst: i.cgst,
          currency: i.currency,
          status: i.status,
          sku: i.sku,
          isVeg: i.isVeg,
          variants: i.variants.map((v) => ({ name: v.name, priceDelta: v.priceDelta })),
          addons: i.addons.map((a) => ({ name: a.name, price: a.price })),
          trackStock: i.trackStock,
          unit: i.unit,
          reorderLevel: i.reorderLevel,
          costPrice: i.costPrice,
          packagingCharge: i.packagingCharge,
          sortOrder: index,
        })),
      })),
  };
}

// ---------------------------------------------------------------------------
// Import planning
// ---------------------------------------------------------------------------

export const MAX_JSON_IMPORT_ITEMS = 2000;

export interface MenuImportError {
  /** Where the problem is, e.g. `Row 4` or `"Coffee" > "Latte"`. */
  location: string;
  message: string;
}

export interface ExistingMenu {
  categories: Array<{ id: number; name: string; sortOrder: number }>;
  items: Array<{ id: number; name: string; categoryId: number; sku: string | null }>;
}

/** Category fields to write. A field that is absent was not in the file and is left unchanged. */
export type PlannedCategoryValues = CategoryPatch & { name: string; sortOrder?: number };

export interface PlannedCategory {
  existingId: number | null;
  /** Lower-cased name, which is how items refer to their category. */
  key: string;
  values: PlannedCategoryValues;
}

/** Item fields to write. Absent fields are left unchanged on update and take the column default on create. */
export type PlannedItemValues = Omit<MenuJsonItem, "sortOrder">;

export interface PlannedItem {
  existingId: number | null;
  categoryKey: string;
  values: PlannedItemValues;
}

export interface MenuJsonPlan {
  categories: PlannedCategory[];
  items: PlannedItem[];
  totalItems: number;
  errors: MenuImportError[];
}

/** True when the file content is JSON rather than CSV. A CSV header never starts with `{`. */
export function looksLikeJson(content: string): boolean {
  return content.replace(/^﻿/, "").trimStart().startsWith("{");
}

function firstIssue(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid value";
  const path = issue.path.map(String).join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

/**
 * Checks a JSON menu file against the current menu and works out what to create and update. Items match an
 * existing one by SKU, then by name within the same category, the same rules as the CSV import. New items get
 * the default SGST and CGST from settings when the file leaves them out.
 *
 * Throws an `Error` with a readable message when the file as a whole is unusable (not JSON, wrong format).
 */
export function planMenuJsonImport(
  content: string,
  existing: ExistingMenu,
  defaults: { sgst: string; cgst: string },
): MenuJsonPlan {
  let raw: unknown;
  try {
    raw = JSON.parse(content.replace(/^﻿/, ""));
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  const envelope = menuJsonFileSchema.safeParse(raw);
  if (!envelope.success) throw new Error(firstIssue(envelope.error));

  const errors: MenuImportError[] = [];
  const categoryByKey = new Map(existing.categories.map((c) => [c.name.toLowerCase(), c]));
  const itemBySku = new Map(existing.items.filter((i) => i.sku).map((i) => [(i.sku as string).toLowerCase(), i]));
  const itemByNameCategory = new Map(existing.items.map((i) => [`${i.categoryId}:${i.name.toLowerCase()}`, i]));

  const categories: PlannedCategory[] = [];
  const items: PlannedItem[] = [];
  const seenCategories = new Set<string>();
  const seenSkus = new Map<string, string>();
  const seenNames = new Set<string>();
  const matched = new Map<number, string>();
  let totalItems = 0;

  envelope.data.categories.forEach((rawCategory, categoryIndex) => {
    const parsed = menuJsonCategorySchema.safeParse(rawCategory);
    if (!parsed.success) {
      const name = (rawCategory as { name?: unknown } | null)?.name;
      const location = typeof name === "string" && name.trim() ? `"${name.trim()}"` : `Category ${categoryIndex + 1}`;
      errors.push({ location, message: firstIssue(parsed.error) });
      return;
    }
    const { items: rawItems, ...categoryValues } = parsed.data;
    const key = categoryValues.name.toLowerCase();
    const categoryLabel = `"${categoryValues.name}"`;
    if (seenCategories.has(key)) {
      errors.push({ location: categoryLabel, message: "This category appears more than once in the file." });
      return;
    }
    seenCategories.add(key);
    const current = categoryByKey.get(key);
    categories.push({ existingId: current?.id ?? null, key, values: categoryValues });

    rawItems.forEach((rawItem, itemIndex) => {
      totalItems++;
      const result = menuJsonItemSchema.safeParse(rawItem);
      const rawName = (rawItem as { name?: unknown } | null)?.name;
      const location = `${categoryLabel} > ${
        result.success
          ? `"${result.data.name}"`
          : typeof rawName === "string" && rawName.trim()
            ? `"${rawName.trim()}"`
            : `item ${itemIndex + 1}`
      }`;
      if (!result.success) {
        errors.push({ location, message: firstIssue(result.error) });
        return;
      }
      const { sortOrder: _ignored, ...values } = result.data;

      const nameKey = `${key}:${values.name.toLowerCase()}`;
      if (seenNames.has(nameKey)) {
        errors.push({ location, message: "This item appears more than once in the category." });
        return;
      }
      seenNames.add(nameKey);
      if (values.sku) {
        const skuKey = values.sku.toLowerCase();
        const other = seenSkus.get(skuKey);
        if (other) {
          errors.push({ location, message: `SKU "${values.sku}" is also used by ${other}.` });
          return;
        }
        seenSkus.set(skuKey, location);
      }

      const match =
        (values.sku ? itemBySku.get(values.sku.toLowerCase()) : undefined) ??
        (current ? itemByNameCategory.get(`${current.id}:${values.name.toLowerCase()}`) : undefined);
      if (match) {
        const other = matched.get(match.id);
        if (other) {
          errors.push({ location, message: `Matches the same existing item as ${other}.` });
          return;
        }
        matched.set(match.id, location);
      }

      items.push({
        existingId: match?.id ?? null,
        categoryKey: key,
        values: match ? values : { ...values, sgst: values.sgst ?? defaults.sgst, cgst: values.cgst ?? defaults.cgst },
      });
    });
  });

  if (totalItems > MAX_JSON_IMPORT_ITEMS) {
    throw new Error(`The file has ${totalItems} items. The limit is ${MAX_JSON_IMPORT_ITEMS}.`);
  }
  return { categories, items, totalItems, errors };
}
