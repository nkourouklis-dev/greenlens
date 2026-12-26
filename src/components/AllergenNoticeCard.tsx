import { ShieldAlert } from "lucide-react";
import type { AllergenNotice } from "../types";

export default function AllergenNoticeCard({ notice, cosmetic }: {
  notice: AllergenNotice | null;
  cosmetic?: boolean;
}) {
  const traces = notice?.traceLabels ?? [];
  const labels = (notice?.labels ?? []).map((label, index) =>
    notice?.keys?.[index] === "gluten" && notice.cereals?.length
      ? "Σιτηρά (" + notice.cereals.join(", ") + ") · ένδειξη γλουτένης" : label);
  const found = labels.length > 0 || traces.length > 0;
  return (
    <section className={found
      ? "mt-3 flex gap-3 rounded-2xl border border-[#efd9ac] bg-[#fff7e7] p-4 text-amber-50"
      : "mt-3 flex gap-2 rounded-2xl border border-line-subtle bg-surface p-3 text-ink-muted"}>
      <ShieldAlert className="mt-0.5 shrink-0" size={19} aria-hidden />
      <div className="min-w-0 space-y-1 text-sm leading-5">
        <h2 className="font-bold">{cosmetic ? "Αρωματικές ουσίες" : "Αλλεργιογόνα"}</h2>
        {labels.length > 0 && <p className="break-words">{labels.join(" · ")}</p>}
        {traces.length > 0 && <p><strong>Πιθανά ίχνη</strong> · {traces.join(" · ")}</p>}
        {notice?.conflict && <p className="font-semibold text-red-100">Αντικρουόμενες ενδείξεις για τη γλουτένη.</p>}
        {!found && <p>Δεν έχουμε επιβεβαιωμένη πληροφορία για αλλεργιογόνα.</p>}
        <p className="text-[13px] leading-5">Αν έχεις αλλεργία, έλεγξε πάντα τη συσκευασία.</p>
      </div>
    </section>
  );
}
