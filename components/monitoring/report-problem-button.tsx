"use client";

import { LifeBuoy, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { gooeyToast } from "goey-toast";
import { readActiveRestaurant } from "@/lib/active-restaurant";
import { readActivePosStaffId } from "@/lib/pos-active-staff";
import { DEFAULT_STAFF_MEMBERS, loadStaffFromStorage, staffRoleLabel } from "@/lib/staff";

const TOPICS = [
  { value: "orders", label: "Orders, kitchen or tables" },
  { value: "menu", label: "Menu, QR code or online orders" },
  { value: "payments", label: "Payments and money" },
  { value: "other", label: "Something else" },
];

const toBase64 = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });

/** The staff member signed in on the POS on this device, if any. */
function activeStaff(): { name: string; role: string } | null {
  const id = readActivePosStaffId();
  if (!id) return null;
  const m = (loadStaffFromStorage() ?? DEFAULT_STAFF_MEMBERS).find((s) => s.id === id);
  return m ? { name: m.name, role: staffRoleLabel(m.roleId) } : null;
}

/** Guest pages (QR menu, online ordering) don't show the staff button. */
const GUEST = /^\/(menu|order)(\/|$)/;

/** "Report a problem": restaurant staff describe what went wrong (optionally with a screenshot) and the Ventra Food team is told at once. */
export function ReportProblemButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("orders");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [restaurantName, setRestaurantName] = useState("");
  const [staff, setStaff] = useState<{ name: string; role: string } | null>(null);
  const [name, setName] = useState("");
  if (GUEST.test(pathname)) return null;

  function openForm() {
    const s = activeStaff();
    setStaff(s);
    setName(s?.name ?? "");
    setRestaurantName(readActiveRestaurant().name);
    setOpen(true);
  }

  async function submit() {
    if (note.trim().length < 5) return void gooeyToast.error("Tell us a little about what happened.");
    if (file && file.size > 1_000_000) return void gooeyToast.error("The screenshot is too big. Please use one under 1 MB.");
    setBusy(true);
    try {
      const screenshot = file ? { mime: file.type, base64: await toBase64(file) } : undefined;
      const res = await fetch("/api/zf-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "REPORT",
          topic,
          note,
          url: location.pathname,
          restaurant: readActiveRestaurant().slug,
          reporterName: name.trim() || undefined,
          // The role is only known for the staff member on the POS shift.
          reporterRole: staff && name.trim() === staff.name ? staff.role : undefined,
          screenshot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send");
      gooeyToast.success("Thank you. Our team has your report and will look at it.");
      setOpen(false);
      setNote("");
      setFile(null);
    } catch (e) {
      gooeyToast.error(e instanceof Error ? e.message : "Could not send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openForm}
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white/95 px-3 py-2 text-xs font-medium text-neutral-800 shadow-md backdrop-blur hover:bg-neutral-50"
      >
        <LifeBuoy className="size-4 text-[var(--pos-primary)]" /> Report a problem
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="zf-report-title" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 id="zf-report-title" className="text-lg font-semibold">Report a problem</h2>
                <p className="text-sm text-neutral-500">Tell us what went wrong. The Ventra Food team gets it straight away.</p>
                {restaurantName && <p className="mt-1 text-xs text-neutral-500">Sent from {restaurantName}</p>}
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded-full p-1 hover:bg-neutral-100">
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3">
              <label className="block text-sm font-medium">
                Your name
                <input className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="So we know who to ask" />
              </label>
              <label className="block text-sm font-medium">
                What is it about?
                <select className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {TOPICS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                What happened?
                <textarea className="mt-1 min-h-28 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: kitchen tickets stopped showing after 7pm." />
              </label>
              <label className="block text-sm font-medium">
                Screenshot (optional)
                <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <p className="text-xs text-neutral-500">Please don&apos;t include passwords or card numbers.</p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-neutral-200 px-4 py-2 text-sm font-medium hover:bg-neutral-50">Cancel</button>
              <button type="button" onClick={submit} disabled={busy} className="rounded-lg bg-[var(--pos-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)] disabled:opacity-60">
                {busy ? "Sending…" : "Send report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
