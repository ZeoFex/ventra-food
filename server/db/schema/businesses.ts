import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/**
 * Restaurants. Deliberately the same table name and column names as
 * VentraPOS `businesses` (server/db/schema/businesses.ts in ventrav1), but
 * only the columns ventra-food needs. When ventra-food merges into
 * VentraPOS, these rows map 1:1 onto VentraPOS businesses.
 */
export const businesses = pgTable(
  "businesses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    /** Public storefront slug: /order/{slug} */
    slug: varchar("slug", { length: 255 }).unique().notNull(),
    businessType: varchar("business_type", { length: 100 })
      .default("restaurant")
      .notNull(),
    /** Short line under the name on the storefront. */
    tagline: varchar("tagline", { length: 255 }),
    city: varchar("city", { length: 100 }),
    currency: varchar("currency", { length: 10 }).default("GHS").notNull(),
    brandColor: varchar("brand_color", { length: 20 }),
    logoUrl: text("logo_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("businesses_slug_idx").on(t.slug)],
);
