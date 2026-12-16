import { NextResponse } from "next/server";
import { menuPayloadSchema, readMenu, replaceMenu } from "@/server/food/menu";
import { readJson, requireStaff, resolveRestaurant } from "@/server/food/http";

/** Public: the menu of one restaurant (POS, QR menu and storefront). */
export async function GET(req: Request) {
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;
  const menu = await readMenu(r.db, r.business.id);
  return NextResponse.json(menu);
}

/** Staff: replace the whole menu (categories + dishes). */
export async function PUT(req: Request) {
  const denied = requireStaff(req);
  if (denied) return denied;
  const r = await resolveRestaurant(req);
  if ("error" in r) return r.error;

  const parsed = menuPayloadSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_menu", issues: parsed.error.issues.slice(0, 5) },
      { status: 400 },
    );
  }
  const catIds = new Set(parsed.data.categories.map((c) => c.id));
  const orphan = parsed.data.dishes.find((d) => !catIds.has(d.categoryId));
  if (orphan) {
    return NextResponse.json(
      { error: "invalid_menu", message: `Dish "${orphan.name}" has no section.` },
      { status: 400 },
    );
  }

  await replaceMenu(r.db, r.business.id, parsed.data);
  return NextResponse.json({ ok: true });
}
