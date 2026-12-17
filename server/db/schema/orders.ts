import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  decimal,
  timestamp,
  jsonb,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";

export const foodOrderStatusEnum = pgEnum("food_order_status", [
  "pending_payment",
  "placed",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "completed",
  "cancelled",
]);

export const foodFulfillmentEnum = pgEnum("food_fulfillment", [
  "pickup",
  "delivery",
]);

export const foodPaymentMethodEnum = pgEnum("food_payment_method", [
  "momo",
  "card",
  "cod",
]);

export const foodPaymentStatusEnum = pgEnum("food_payment_status", [
  "pending",
  "paid",
  "cod",
]);

/** Online (storefront) orders. */
export const foodOrders = pgTable(
  "food_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    /** Customer-facing reference, e.g. WEB-M3K9Z1. */
    ref: varchar("ref", { length: 40 }).unique().notNull(),
    status: foodOrderStatusEnum("status").notNull(),
    fulfillment: foodFulfillmentEnum("fulfillment").notNull(),
    paymentMethod: foodPaymentMethodEnum("payment_method").notNull(),
    paymentStatus: foodPaymentStatusEnum("payment_status").notNull(),
    customerName: varchar("customer_name", { length: 160 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 40 }).notNull(),
    customerEmail: varchar("customer_email", { length: 320 }),
    /** Delivery address snapshot (CustomerAddress shape). */
    address: jsonb("address"),
    scheduledNote: text("scheduled_note"),
    couponCode: varchar("coupon_code", { length: 60 }),
    subtotalGhs: decimal("subtotal_ghs", { precision: 12, scale: 2 }).notNull(),
    discountGhs: decimal("discount_ghs", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    deliveryFeeGhs: decimal("delivery_fee_ghs", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    taxGhs: decimal("tax_ghs", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    totalGhs: decimal("total_ghs", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("food_orders_business_created_idx").on(t.businessId, t.createdAt),
    index("food_orders_business_status_idx").on(t.businessId, t.status),
  ],
);

export const foodOrderLines = pgTable(
  "food_order_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => foodOrders.id, { onDelete: "cascade" }),
    position: integer("position").default(0).notNull(),
    /** Dish id at time of order (dish may later be renamed or removed). */
    dishId: varchar("dish_id", { length: 64 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    qty: integer("qty").notNull(),
    unitPriceGhs: decimal("unit_price_ghs", { precision: 12, scale: 2 }).notNull(),
    lineTotalGhs: decimal("line_total_ghs", { precision: 12, scale: 2 }).notNull(),
  },
  (t) => [index("food_order_lines_order_idx").on(t.orderId)],
);
