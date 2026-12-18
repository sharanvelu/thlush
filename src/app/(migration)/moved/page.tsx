import type { Metadata } from "next";
import { MovedNotice } from "@/components/migration/moved-notice";

export const metadata: Metadata = { title: "We've moved to Tabwise", robots: { index: false } };

/** Every POS page redirects here now that the site has moved to Tabwise (see `lib/migration.ts`). Public. */
export default function MovedPage() {
  return <MovedNotice />;
}
