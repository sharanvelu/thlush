import { ok, parseBody, withAuth } from "@/lib/api";
import { menuImportSchema } from "@/lib/validation/menu";
import * as MenuService from "@/services/MenuService";

/** Takes a CSV or JSON file. `dryRun: true` validates and previews; `dryRun: false` writes everything or nothing. */
export const POST = withAuth(
  async (req, { user }) => {
    const { content, dryRun } = await parseBody(req, menuImportSchema);
    return ok(await MenuService.importMenu(content, { dryRun, userId: user.id }));
  },
  { permission: "menu.manage" },
);
