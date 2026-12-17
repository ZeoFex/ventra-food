import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  decimal,
  timestamp,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";

/**
 * Menu sections (root + sub-sections). `id` is the app's own id
 * (e.g. "cat-grill"), unique within a restaurant.
 */
export const foodMenuCategories = pgTable(
  "food_menu_categories",
  {
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    id: varchar("id", { length: 64 }).notNull(),
    label: varchar("label", { length: 120 }).notNull(),
    parentId: varchar("parent_id", { length: 64 }),
    sortOrder: integer("sort_order").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.businessId, t.id] })],
);

/** Sellable dishes. `id` is the app's own id (e.g. "pos-jollof"). */
export const foodDishes = pgTable(
  "food_dishes",
  {
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    id: varchar("id", { length: 64 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    priceGhs: decimal("price_ghs", { precision: 12, scale: 2 }).notNull(),
    imageUrl: text("image_url").notNull().default(""),
    /** Show image as a circle on the POS grid. */
    round: boolean("round").default(false).notNull(),
    categoryId: varchar("category_id", { length: 64 }).notNull(),
    brand: varchar("brand", { length: 20 }).default("house").notNull(),
    active: boolean("active").default(true).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.businessId, t.id] }),
    index("food_dishes_category_idx").on(t.businessId, t.categoryId),
  ],
);
