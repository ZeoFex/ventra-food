import { NextResponse } from "next/server";
import {
  createOrder,
  createOrderSchema,
  listOrders,
  OrderValidationError,
} from "@/server/food/orders";
import { readJson, requireStaff, resolveRestaurant } from "@/server/food/http";

/** Staff: recent online orders for one restaurant (POS inbox). */
export async function GET(req: Request) {
  const denied = requireStaff(req);
  if (denied) return denied;
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;
  const orders = await listOrders(r.db, r.business.id, r.business.slug);
  return NextResponse.json({ orders });
}

/** Public: a customer places an order from the storefront. */
export async function POST(req: Request) {
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;

  const parsed = createOrderSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_order", issues: parsed.error.issues.slice(0, 5) },
      { status: 400 },
    );
  }
  if (parsed.data.restaurantSlug.toLowerCase() !== r.business.slug) {
    return NextResponse.json({ error: "restaurant_mismatch" }, { status: 400 });
  }

  try {
    const order = await createOrder(r.db, r.business.id, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderValidationError) {
      return NextResponse.json(
        { error: "invalid_order", message: e.message },
        { status: 400 },
      );
    }
    const code = (e as { code?: string })?.code;
    if (code === "23505") {
      return NextResponse.json({ error: "duplicate_ref" }, { status: 409 });
    }
    throw e;
  }
}
