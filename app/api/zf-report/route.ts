import { NextRequest, NextResponse } from "next/server";
import { allowReport, reportIncident } from "@/server/monitoring/zeofex-monitor";

const TOPICS: Record<string, { label: string; payment: boolean }> = {
  orders: { label: "Orders, kitchen or tables", payment: false },
  payments: { label: "Payments and money", payment: true },
  menu: { label: "Menu, QR code or online orders", payment: false },
  other: { label: "Something else", payment: false },
};
const SHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

/**
 * Browser errors and "Report a problem" from restaurant staff, passed on to the ZeoFex Workspace. The browser never sees the Workspace secret: this route signs on the server.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowReport(`zf-report:${ip}`)) return NextResponse.json({ error: "Too many reports. Try again in a few minutes." }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 1_500_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  // Staff sign-in is not built yet, so the restaurant comes from the page (shown as "said by the browser").
  const restaurant = str(b.restaurant, 120);
  const customerRef = restaurant ? `browser:${restaurant}` : undefined;
  const customerName = restaurant;

  if (b.kind === "REPORT") {
    const topic = TOPICS[String(b.topic)] ?? TOPICS.other!;
    const note = str(b.note, 2000)?.trim();
    if (!note || note.length < 5) return NextResponse.json({ error: "Tell us what happened." }, { status: 422 });
    let screenshot: { mime: string; base64: string } | undefined;
    const s = b.screenshot as { mime?: unknown; base64?: unknown } | undefined;
    if (s && typeof s.mime === "string" && SHOT_TYPES.includes(s.mime) && typeof s.base64 === "string" && s.base64.length < 1_400_000) screenshot = { mime: s.mime, base64: s.base64 };
    await reportIncident({
      kind: "REPORT",
      title: `${topic.label}: ${note.split("\n")[0]!.slice(0, 120)}`,
      message: "Report a problem",
      url: str(b.url, 500),
      category: topic.payment ? "PAYMENT" : "GENERAL",
      customerRef,
      customerName,
      userNote: note,
      data: { topic: String(b.topic ?? "other"), userAgent: req.headers.get("user-agent")?.slice(0, 200) },
      screenshot,
    });
    return NextResponse.json({ ok: true });
  }

  const title = str(b.title, 200);
  if (!title) return NextResponse.json({ ok: true });
  await reportIncident({
    kind: "BROWSER",
    title,
    message: str(b.message, 2000),
    stack: str(b.stack, 8000),
    url: str(b.url, 500),
    customerRef,
    customerName,
    data: { userAgent: req.headers.get("user-agent")?.slice(0, 200) },
  });
  return NextResponse.json({ ok: true });
}
