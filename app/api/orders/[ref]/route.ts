import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrderByRef, ORDER_STATUSES, setOrderStatus } from "@/server/food/orders";
import { readJson, requireStaff, resolveRestaurant } from "@/server/food/http";

/** Public: order tracking. The ref carries a random part, so it is not guessable. */
export async function GET(req: Request, ctx: RouteContext<"/api/orders/[ref]">) {
  const { ref } = await ctx.params;
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;
  const order = await getOrderByRef(r.db, r.business.id, r.business.slug, ref);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ order });
}

const patchSchema = z.object({ status: z.enum(ORDER_STATUSES) });

/** Staff: move an order along (confirmed, preparing, ready, ...). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/orders/[ref]">) {
  const denied = requireStaff(req);
  if (denied) return denied;
  const { ref } = await ctx.params;
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  }
  const ok = await setOrderStatus(r.db, r.business.id, ref, parsed.data.status);
  if (!ok) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
