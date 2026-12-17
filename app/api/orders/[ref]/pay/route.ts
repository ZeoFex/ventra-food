import { NextResponse } from "next/server";
import { markOrderPaid } from "@/server/food/orders";
import { resolveRestaurant } from "@/server/food/http";

/**
 * TEMPORARY: the checkout still simulates payment, so the browser reports
 * "paid" itself. Step 4 replaces this with a verified Paystack/Hubtel
 * webhook. Turn it off in production with FOOD_ALLOW_SIMULATED_PAYMENTS=false.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[ref]/pay">) {
  if (process.env.FOOD_ALLOW_SIMULATED_PAYMENTS === "false") {
    return NextResponse.json({ error: "simulated_payments_disabled" }, { status: 403 });
  }
  const { ref } = await ctx.params;
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;
  const ok = await markOrderPaid(r.db, r.business.id, ref);
  if (!ok) return NextResponse.json({ error: "not_payable" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
