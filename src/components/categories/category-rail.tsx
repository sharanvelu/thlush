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
 * Category sidebar for the "sidebar" menu layout (billing screen and menu list): "All items", then each
 * category with its icon, colour and item count. Picking one shows only that category's items.
 */
export function CategoryRail({ categories, counts, total, selected, onSelect, paused, className }: CategoryNavProps) {
  return (
    <nav aria-label="Categories" className={cn("flex min-h-0 flex-col", className)}>
      <ul className={cn("flex flex-col gap-1 transition-opacity", paused && "opacity-50")}>
        <li>
          <RailButton selected={selected === null} onClick={() => onSelect(null)} count={total}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <LayoutGrid className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 truncate">All items</span>
          </RailButton>
        </li>
        {categories.map((c) => (
          <li key={c.id}>
            <RailButton selected={selected === c.id} onClick={() => onSelect(c.id)} count={counts.get(c.id) ?? 0}>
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

function RailButton({
  selected,
  onClick,
  count,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  count: number;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        selected ? "bg-primary font-medium text-primary-foreground" : "text-foreground hover:bg-accent",
      )}
    >
      {children}
      <span
        className={cn(
          "shrink-0 text-xs tabular-nums",
          selected ? "text-primary-foreground/80" : "text-muted-foreground",
        )}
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
