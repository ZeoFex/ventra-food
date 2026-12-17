/**
 * Seed the demo restaurants and their starter menu.
 *   npm run db:seed
 * Safe to run more than once: existing restaurants are left alone.
 */
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { RESTAURANTS } from "../lib/restaurants";
import { defaultMenuCategories } from "../lib/menu-categories";
import { DEFAULT_SELLABLE_DISHES } from "../lib/pos-catalog";
import { getDb } from "../server/db";
import { businesses } from "../server/db/schema";
import { findBusinessBySlug } from "../server/food/businesses";
import { replaceMenu } from "../server/food/menu";

async function main() {
  const db = getDb();
  if (!db) throw new Error("DATABASE_URL is not set");

  for (const r of RESTAURANTS) {
    let biz = await findBusinessBySlug(db, r.slug);
    if (biz) {
      console.log(`= ${r.slug} already exists`);
      continue;
    }
    [biz] = await db
      .insert(businesses)
      .values({
        name: r.name,
        slug: r.slug,
        tagline: r.tagline,
        city: r.city,
        brandColor: r.brandColor ?? null,
      })
      .returning();
    await replaceMenu(db, biz.id, {
      categories: defaultMenuCategories(),
      dishes: DEFAULT_SELLABLE_DISHES,
    });
    console.log(`+ ${r.slug} created with starter menu`);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
