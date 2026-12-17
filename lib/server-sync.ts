/**
 * Browser side of the ventra-food database.
 *
 * Local storage stays as a fast cache so every screen keeps working the way
 * it did. When the server has a database (DATABASE_URL), these helpers push
 * changes to it and pull other devices' changes back into the cache.
 * When it has none, the API answers 503 `db_not_configured` and the app
 * quietly stays on local storage.
 */

import type { MenuCategory } from "@/lib/menu-categories";
import type { PosProduct } from "@/lib/pos-catalog";
import type {
  CreateOnlineOrderInput,
  OnlineOrder,
  OnlineOrderStatus,
} from "@/lib/online-orders";

function staffToken(): string | null {
  return process.env.NEXT_PUBLIC_QR_ORDER_RELAY_TOKEN?.trim() || null;
}

function staffHeaders(): HeadersInit {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  const t = staffToken();
  if (t) h["x-qr-relay-token"] = t;
  return h;
}

function q(slug: string): string {
  return `restaurant=${encodeURIComponent(slug.trim().toLowerCase())}`;
}

/* ---------------------------------- menu ---------------------------------- */

export type ServerMenu = { categories: MenuCategory[]; dishes: PosProduct[] };

/** null = no database / restaurant not set up / network error: stay local. */
export async function fetchServerMenu(slug: string): Promise<ServerMenu | null> {
  try {
    const res = await fetch(`/api/menu?${q(slug)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ServerMenu>;
    if (!Array.isArray(data.categories) || !Array.isArray(data.dishes)) return null;
    return { categories: data.categories, dishes: data.dishes };
  } catch {
    return null;
  }
}

export async function saveServerMenu(slug: string, menu: ServerMenu): Promise<boolean> {
  try {
    const res = await fetch(`/api/menu?${q(slug)}`, {
      method: "PUT",
      headers: staffHeaders(),
      body: JSON.stringify(menu),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/* --------------------------------- orders --------------------------------- */

export type SubmitOrderResult =
  | { kind: "saved"; order: OnlineOrder }
  | { kind: "local" }
  | { kind: "rejected"; message: string };

/**
 * Send a new storefront order to the server. "local" means there is no
 * database, so the caller should save it in this browser as before.
 */
export async function submitOrderToServer(
  input: CreateOnlineOrderInput & { ref: string },
): Promise<SubmitOrderResult> {
  const paid = input.paymentStatus === "paid";
  const body = {
    ref: input.ref,
    restaurantSlug: input.restaurantSlug,
    fulfillment: input.fulfillment,
    paymentMethod: input.paymentMethod,
    paymentStatus: paid ? "pending" : input.paymentStatus,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerEmail: input.customerEmail || undefined,
    address: input.address,
    scheduledNote: input.scheduledNote || undefined,
    couponCode: input.couponCode || undefined,
    lines: input.lines.map((l) => ({
      productId: l.productId,
      name: l.name,
      qty: l.qty,
      unitPrice: l.unitPrice,
    })),
    discountGhs: input.discountGhs,
    deliveryFeeGhs: input.deliveryFeeGhs,
    taxGhs: input.taxGhs,
  };

  let res: Response;
  try {
    res = await fetch(`/api/orders?${q(input.restaurantSlug)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { kind: "rejected", message: "No connection. Please try again." };
  }

  if (res.status === 503) return { kind: "local" };
  const data = (await res.json().catch(() => ({}))) as {
    order?: OnlineOrder;
    message?: string;
    error?: string;
  };
  if (res.status === 404 && data.error === "restaurant_not_found") {
    return { kind: "local" };
  }
  if (!res.ok || !data.order) {
    return {
      kind: "rejected",
      message: data.message ?? "We couldn't place this order. Please try again.",
    };
  }

  let order = data.order;
  if (paid) {
    const payRes = await fetch(
      `/api/orders/${encodeURIComponent(order.ref)}/pay?${q(input.restaurantSlug)}`,
      { method: "POST" },
    ).catch(() => null);
    if (payRes?.ok) {
      order = { ...order, paymentStatus: "paid", status: "placed" };
    }
  }
  return { kind: "saved", order };
}

/** Staff: all recent orders for the POS inbox. null = stay local. */
export async function fetchServerOrders(slug: string): Promise<OnlineOrder[] | null> {
  try {
    const res = await fetch(`/api/orders?${q(slug)}`, {
      headers: staffHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { orders?: OnlineOrder[] };
    return Array.isArray(data.orders) ? data.orders : null;
  } catch {
    return null;
  }
}

/** Customer tracking: one order. null = stay local. */
export async function fetchServerOrder(
  slug: string,
  ref: string,
): Promise<OnlineOrder | null> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(ref)}?${q(slug)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { order?: OnlineOrder };
    return data.order ?? null;
  } catch {
    return null;
  }
}

/** Staff: fire-and-forget status change. */
export function pushOrderStatus(
  slug: string,
  ref: string,
  status: OnlineOrderStatus,
): void {
  void fetch(`/api/orders/${encodeURIComponent(ref)}?${q(slug)}`, {
    method: "PATCH",
    headers: staffHeaders(),
    body: JSON.stringify({ status }),
  }).catch(() => {});
}
