import { eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { businesses } from "@/server/db/schema";

export async function findBusinessBySlug(db: Database, slug: string) {
  const s = slug.trim().toLowerCase();
  if (!s) return null;
  const rows = await db
    .select()
    .from(businesses)
    .where(eq(businesses.slug, s))
    .limit(1);
  return rows[0] ?? null;
}
