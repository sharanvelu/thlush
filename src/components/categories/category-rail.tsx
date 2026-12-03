"use client";

import { LayoutGrid } from "lucide-react";
import type { ReactNode } from "react";
import { CategoryBadge } from "@/components/categories/category-icon";
import { cn } from "@/lib/utils";

/** What the rail needs to show a category. */
export interface RailCategory {
  id: number;
  name: string;
  color: string | null;
  icon: string | null;
}

interface CategoryNavProps {
  categories: RailCategory[];
  /** Items per category id. A missing id counts as 0. */
  counts: ReadonlyMap<number, number>;
  /** Shown beside "All items". */
  total: number;
  /** The chosen category, or null for "All items". */
  selected: number | null;
  onSelect: (id: number | null) => void;
  /** Greys the list out while a search overrides it. */
  paused?: boolean;
  className?: string;
}

/**
 * "list": each entry is a pill and the chosen one is filled with the accent.
 * "tab": the chosen entry joins the box to its right like a folder tab, with rounded
 * inside corners where the two meet. The rail must sit flush against that box (no gap); see `TAB_RAIL_CLASS`.
 */
export type RailVariant = "list" | "tab";

/**
 * The box a "tab" rail joins needs `rounded-xl border bg-card`: the same colour and border as the chosen entry.
 * Write the classes out at the call site (with any variant prefix in full) so Tailwind can find them.
 */

/**
 * Classes for a "tab" rail. It reaches 1rem into the box and pads that back out, so the chosen entry (1px past the
 * rail) and its corner curves (0.75rem) are not cut off when the rail scrolls. The vertical padding keeps the
 * curves clear of the box's own rounded corners. Stacked above the box so the entry covers the box's border.
 */
export const TAB_RAIL_CLASS = "relative z-10 -mr-4 overflow-y-auto py-6 pr-4";

/**
 * Category sidebar for the "sidebar" menu layout (billing screen and menu list): "All items", then each
 * category with its icon, colour and item count. Picking one shows only that category's items.
 */
export function CategoryRail({
  categories,
  counts,
  total,
  selected,
  onSelect,
  paused,
  variant = "list",
  className,
}: CategoryNavProps & { variant?: RailVariant }) {
  return (
    <nav aria-label="Categories" className={cn("flex min-h-0 flex-col", className)}>
      {/* A "tab" rail dims each entry's contents instead, so the chosen tab stays opaque where it joins the box. */}
      <ul className={cn("flex flex-col gap-1 transition-opacity", paused && variant === "list" && "opacity-50")}>
        <li>
          <RailButton
            variant={variant}
            paused={paused}
            selected={selected === null}
            onClick={() => onSelect(null)}
            count={total}
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <LayoutGrid className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 truncate">All items</span>
          </RailButton>
        </li>
        {categories.map((c) => (
          <li key={c.id}>
            <RailButton
              variant={variant}
              paused={paused}
              selected={selected === c.id}
              onClick={() => onSelect(c.id)}
              count={counts.get(c.id) ?? 0}
            >
              <CategoryBadge icon={c.icon} color={c.color} className="size-7 rounded-md" />
              <span className="min-w-0 flex-1 truncate" title={c.name}>
                {c.name}
              </span>
            </RailButton>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The chosen "tab" entry: card-coloured with a border on three sides, with an accent tint that fades out towards
 * the box (over `bg-card`, so it ends exactly in the box colour at the joint), 1px wider than the rail so it covers the
 * box's left border. `before` and `after` draw the inside curves above and below it: a quarter-circle border whose
 * card-coloured shadow fills the corner and hides the straight edges underneath.
 */
const TAB_SELECTED = [
  "relative -mr-px w-[calc(100%+1px)] rounded-l-lg rounded-r-none border border-r-0 bg-card bg-linear-to-r from-primary/25 to-transparent font-semibold text-foreground",
  "before:pointer-events-none before:absolute before:right-0 before:bottom-full before:size-3 before:rounded-br-[0.75rem] before:border-r before:border-b before:border-border before:shadow-[0.375rem_0.375rem_0_0.375rem_var(--card)] before:content-['']",
  "after:pointer-events-none after:absolute after:top-full after:right-0 after:size-3 after:rounded-tr-[0.75rem] after:border-t after:border-r after:border-border after:shadow-[0.375rem_-0.375rem_0_0.375rem_var(--card)] after:content-['']",
].join(" ");

function RailButton({
  variant,
  paused,
  selected,
  onClick,
  count,
  children,
}: {
  variant: RailVariant;
  paused?: boolean;
  selected: boolean;
  onClick: () => void;
  count: number;
  children: ReactNode;
}) {
  const tab = variant === "tab";
  const filled = selected && !tab;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        filled && "bg-primary font-medium text-primary-foreground",
        tab && selected && TAB_SELECTED,
        // Unselected tabs stop short of the box, so only the chosen one touches it.
        tab && !selected && "w-[calc(100%-0.5rem)]",
        tab && paused && "*:opacity-50",
        !selected && "text-foreground hover:bg-accent",
      )}
    >
      {children}
      <span
        className={cn("shrink-0 text-xs tabular-nums", filled ? "text-primary-foreground/80" : "text-muted-foreground")}
      >
        {count}
      </span>
    </button>
  );
}

/**
 * The same choice as a row of chips that scrolls sideways, for widths too narrow for the sidebar.
 * Also the category row of the grouped billing layout.
 */
export function CategoryStrip({
  categories,
  counts,
  selected,
  onSelect,
  paused,
  className,
}: Omit<CategoryNavProps, "total" | "counts"> & { counts?: ReadonlyMap<number, number> }) {
  return (
    <div
      className={cn("-mx-1 flex gap-2 overflow-x-auto px-1 py-1", paused && "opacity-50", className)}
      role="group"
      aria-label="Categories"
    >
      <StripChip selected={selected === null} onClick={() => onSelect(null)}>
        All
      </StripChip>
      {categories.map((c) => (
        <StripChip key={c.id} selected={selected === c.id} onClick={() => onSelect(c.id)}>
          <CategoryBadge icon={c.icon} color={c.color} className="size-5 rounded" />
          {c.name}
          {counts ? (
            <span
              className={cn(
                "text-xs tabular-nums",
                selected === c.id ? "text-primary-foreground/80" : "text-muted-foreground",
              )}
            >
              {counts.get(c.id) ?? 0}
            </span>
          ) : null}
        </StripChip>
      ))}
    </div>
  );
}

function StripChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
        selected ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
