import { NextResponse } from "next/server";
import { getDb, type Database } from "@/server/db";
import { findBusinessBySlug } from "@/server/food/businesses";
import { validateQrRelayRequest } from "@/lib/qr-order-relay-auth";

type Ok = { db: Database; business: NonNullable<Awaited<ReturnType<typeof findBusinessBySlug>>> };

/**
 * Resolve the database and the restaurant named by ?restaurant=<slug>.
 * Returns a ready error response when either is missing.
 * 503 `db_not_configured` tells the browser to keep using local storage.
 */
export async function resolveRestaurant(
  req: Request,
): Promise<Ok | { error: NextResponse }> {
  const db = getDb();
  if (!db) {
    return {
      error: NextResponse.json({ error: "db_not_configured" }, { status: 503 }),
    };
  }
  const slug = new URL(req.url).searchParams.get("restaurant") ?? "";
  const business = await findBusinessBySlug(db, slug);
  if (!business) {
    return {
      error: NextResponse.json({ error: "restaurant_not_found" }, { status: 404 }),
    };
  }
  return { db, business };
}

/**
 * Staff-only check. INTERIM: uses the venue relay token the POS and kitchen
 * board already share. Step 3 (real staff logins) replaces this.
 */
export function requireStaff(req: Request): NextResponse | null {
  if (validateQrRelayRequest(req)) return null;
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
