import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/server/db";
import { foodDishes, foodOrderLines, foodOrders } from "@/server/db/schema";
import type { OnlineOrder, OnlineOrderStatus } from "@/lib/online-orders";
import { ONLINE_ORDER_REF_PATTERN } from "@/lib/online-orders";

const money = z.number().finite().min(0).max(10_000_000);

const addressSchema = z
  .object({
    id: z.string().max(80),
    label: z.string().max(80),
    line1: z.string().max(300),
    area: z.string().max(160),
    city: z.string().max(120),
    notes: z.string().max(500).optional(),
    isDefault: z.boolean().optional(),
  })
  .passthrough();

export const ORDER_STATUSES = [
  "pending_payment",
  "placed",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "completed",
  "cancelled",
] as const satisfies readonly OnlineOrderStatus[];

export const createOrderSchema = z.object({
  ref: z.string().regex(ONLINE_ORDER_REF_PATTERN),
  restaurantSlug: z.string().trim().min(1).max(255),
  fulfillment: z.enum(["pickup", "delivery"]),
  paymentMethod: z.enum(["momo", "card", "cod"]),
  /** Customers can only create unpaid orders; "paid" comes from /pay. */
  paymentStatus: z.enum(["pending", "cod"]),
  customerName: z.string().trim().min(1).max(160),
  customerPhone: z.string().trim().min(5).max(40),
  customerEmail: z.string().trim().email().max(320).optional(),
  address: addressSchema.optional(),
  scheduledNote: z.string().trim().max(500).optional(),
  couponCode: z.string().trim().max(60).optional(),
  lines: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(64),
        name: z.string().trim().min(1).max(160),
        qty: z.number().int().min(1).max(500),
        unitPrice: money,
      }),
    )
    .min(1)
    .max(100),
  discountGhs: money,
  deliveryFeeGhs: money,
  taxGhs: money,
});

export type CreateOrderBody = z.infer<typeof createOrderSchema>;

const round2 = (n: number) => Math.round(n * 100) / 100;

export class OrderValidationError extends Error {}

/**
 * Create an order. Prices come from the restaurant's menu in the database,
 * not from the browser, so a customer cannot change what they pay.
 */
export async function createOrder(
  db: Database,
  businessId: string,
  body: CreateOrderBody,
): Promise<OnlineOrder> {
  const dishIds = [...new Set(body.lines.map((l) => l.productId))];
  const dishes = await db
    .select()
    .from(foodDishes)
    .where(
      and(eq(foodDishes.businessId, businessId), inArray(foodDishes.id, dishIds)),
    );
  const byId = new Map(dishes.map((d) => [d.id, d]));

  const lines = body.lines.map((l) => {
    const dish = byId.get(l.productId);
    if (!dish || !dish.active) {
      throw new OrderValidationError(`"${l.name}" is no longer on the menu.`);
    }
    const unitPrice = Number(dish.priceGhs);
    return {
      productId: dish.id,
      name: dish.name,
      qty: l.qty,
      unitPrice,
      lineTotal: round2(unitPrice * l.qty),
    };
  });

  const subtotal = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
  // Discounts are still worked out in the browser until promotions move to
  // the server; never let one exceed the food subtotal.
  const discount = round2(Math.min(body.discountGhs, subtotal));
  const deliveryFee = body.fulfillment === "delivery" ? round2(body.deliveryFeeGhs) : 0;
  const tax = round2(body.taxGhs);
  const total = round2(subtotal - discount + deliveryFee + tax);
  const status: OnlineOrderStatus =
    body.paymentStatus === "pending" ? "pending_payment" : "placed";

  const order = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(foodOrders)
      .values({
        businessId,
        ref: body.ref,
        status,
        fulfillment: body.fulfillment,
        paymentMethod: body.paymentMethod,
        paymentStatus: body.paymentStatus,
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerEmail: body.customerEmail ?? null,
        address: body.fulfillment === "delivery" ? (body.address ?? null) : null,
        scheduledNote: body.scheduledNote ?? null,
        couponCode: body.couponCode ?? null,
        subtotalGhs: subtotal.toFixed(2),
        discountGhs: discount.toFixed(2),
        deliveryFeeGhs: deliveryFee.toFixed(2),
        taxGhs: tax.toFixed(2),
        totalGhs: total.toFixed(2),
      })
      .returning();
    await tx.insert(foodOrderLines).values(
      lines.map((l, i) => ({
        orderId: row.id,
        position: i,
        dishId: l.productId,
        name: l.name,
        qty: l.qty,
        unitPriceGhs: l.unitPrice.toFixed(2),
        lineTotalGhs: l.lineTotal.toFixed(2),
      })),
    );
    return row;
  });

  return toOnlineOrder(order, body.restaurantSlug, lines);
}

type OrderRow = typeof foodOrders.$inferSelect;
type LineRow = typeof foodOrderLines.$inferSelect;

function toOnlineOrder(
  o: OrderRow,
  restaurantSlug: string,
  lines: OnlineOrder["lines"],
): OnlineOrder {
  return {
    ref: o.ref,
    restaurantSlug: restaurantSlug.trim().toLowerCase(),
    status: o.status,
    fulfillment: o.fulfillment,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    customerEmail: o.customerEmail ?? undefined,
    address: (o.address as OnlineOrder["address"]) ?? undefined,
    scheduledNote: o.scheduledNote ?? undefined,
    couponCode: o.couponCode ?? undefined,
    lines,
    subtotalGhs: Number(o.subtotalGhs),
    discountGhs: Number(o.discountGhs),
    deliveryFeeGhs: Number(o.deliveryFeeGhs),
    taxGhs: Number(o.taxGhs),
    totalGhs: Number(o.totalGhs),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

function linesFor(rows: LineRow[]): OnlineOrder["lines"] {
  return [...rows]
    .sort((a, b) => a.position - b.position)
    .map((l) => ({
      productId: l.dishId,
      name: l.name,
      qty: l.qty,
      unitPrice: Number(l.unitPriceGhs),
      lineTotal: Number(l.lineTotalGhs),
    }));
}

async function withLines(
  db: Database,
  orders: OrderRow[],
  restaurantSlug: string,
): Promise<OnlineOrder[]> {
  if (orders.length === 0) return [];
  const lines = await db
    .select()
    .from(foodOrderLines)
    .where(inArray(foodOrderLines.orderId, orders.map((o) => o.id)));
  const byOrder = new Map<string, LineRow[]>();
  for (const l of lines) {
    const list = byOrder.get(l.orderId) ?? [];
    list.push(l);
    byOrder.set(l.orderId, list);
  }
  return orders.map((o) =>
    toOnlineOrder(o, restaurantSlug, linesFor(byOrder.get(o.id) ?? [])),
  );
}

export async function listOrders(
  db: Database,
  businessId: string,
  restaurantSlug: string,
  limit = 200,
): Promise<OnlineOrder[]> {
  const rows = await db
    .select()
    .from(foodOrders)
    .where(eq(foodOrders.businessId, businessId))
    .orderBy(desc(foodOrders.createdAt))
    .limit(limit);
  return withLines(db, rows, restaurantSlug);
}

export async function getOrderByRef(
  db: Database,
  businessId: string,
  restaurantSlug: string,
  ref: string,
): Promise<OnlineOrder | null> {
  const rows = await db
    .select()
    .from(foodOrders)
    .where(and(eq(foodOrders.businessId, businessId), eq(foodOrders.ref, ref)))
    .limit(1);
  const [o] = await withLines(db, rows, restaurantSlug);
  return o ?? null;
}

export async function setOrderStatus(
  db: Database,
  businessId: string,
  ref: string,
  status: OnlineOrderStatus,
): Promise<boolean> {
  const rows = await db
    .update(foodOrders)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(foodOrders.businessId, businessId), eq(foodOrders.ref, ref)))
    .returning({ id: foodOrders.id });
  return rows.length > 0;
}

/**
 * Mark an order paid. TEMPORARY: payments are still simulated in the
 * browser. Step 4 (real Paystack/Hubtel payments) replaces this with the
 * gateway's verified webhook.
 */
export async function markOrderPaid(
  db: Database,
  businessId: string,
  ref: string,
): Promise<boolean> {
  const rows = await db
    .update(foodOrders)
    .set({ paymentStatus: "paid", status: "placed", updatedAt: new Date() })
    .where(
      and(
        eq(foodOrders.businessId, businessId),
        eq(foodOrders.ref, ref),
        eq(foodOrders.status, "pending_payment"),
      ),
    )
    .returning({ id: foodOrders.id });
  return rows.length > 0;
}
