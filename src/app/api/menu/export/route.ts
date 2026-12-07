import { parseQuery, withAuth } from "@/lib/api";
import { menuExportQuerySchema, menuListQuerySchema } from "@/lib/validation/menu";
import * as MenuService from "@/services/MenuService";

/** CSV (default) or JSON (`?format=json`) of the items matching the same filters as the list. */
export const GET = withAuth(
  async (req) => {
    const { q, category, status } = parseQuery(req, menuListQuerySchema);
    const { format } = parseQuery(req, menuExportQuerySchema);
    const day = new Date().toISOString().slice(0, 10);
    if (format === "json") {
      const file = await MenuService.exportMenuJson({ q, category, status });
      return new Response(`${JSON.stringify(file, null, 2)}\n`, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="menu-${day}.json"`,
          "Cache-Control": "no-store",
        },
      });
    }
    const csv = await MenuService.exportMenuCsv({ q, category, status });
    return new Response(`﻿${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="menu-${day}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  },
  { permission: "menu.view" },
);
