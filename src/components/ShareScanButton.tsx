import { useState } from "react";
import { isApp } from "../native/runtime";
import type { ScoreBreakdown } from "../types";

type ShareScanButtonProps = {
  productName?: string;
  barcode: string;
  score?: number | null;
  band?: ScoreBreakdown["band"] | null;
  category?: string | null;
  allergens?: string[];
  cereals?: string[];
  traces?: string[];
  conflict?: boolean;
  partial?: boolean;
  reviewed?: boolean;
};

const GREENLENS_URL = "https://greenlens.stoaops.com";

// Mirrors the dot colors in scoreBand.ts, so a shared scan reads the same
// verdict color as the app itself; insufficient_data gets no emoji since
// there is no verdict to color.
const BAND_EMOJI: Record<ScoreBreakdown["band"], string> = {
  excellent: "🟢",
  good: "🟢",
  moderate: "🟡",
  attention: "🟠",
  high_attention: "🔴",
  insufficient_data: "",
};

export default function ShareScanButton({
  productName,
  barcode,
  score,
  band,
  category,
  allergens, cereals, traces, conflict, partial, reviewed,
}: ShareScanButtonProps) {
  const [feedback, setFeedback] = useState("");

  function buildShareText(): string {
    const lines: string[] = [];

    const title = productName?.trim() || "Προϊόν";
    const emoji = band ? BAND_EMOJI[band] : "";
    const categoryLabel = category?.trim();

    const headline = [
      typeof score === "number"
        ? `${title}: ${score}/100`
        : title,
      categoryLabel ? `(${categoryLabel})` : "",
    ]
      .filter(Boolean)
      .join(" ");

    lines.push(emoji ? `${emoji} ${headline}` : headline);

    if (partial) lines.push("Μερική βαθμολογία");
    if (!reviewed) lines.push("Χωρίς επιβεβαίωση συντάκτη");
    if (allergens?.length) lines.push("Εντοπίστηκαν στην ετικέτα — " + allergens.join(", "));
    if (cereals?.length) lines.push("Σιτηρά — " + cereals.join(", "));
    if (traces?.length) lines.push("Πιθανά ίχνη — " + traces.join(", "));
    if (conflict) lines.push("Αντικρουόμενες ενδείξεις για τη γλουτένη.");
    lines.push("Αν έχεις αλλεργία, έλεγξε τη συσκευασία.");

    if (barcode?.trim()) {
      lines.push("", `Barcode: ${barcode.trim()}`);
    }

    lines.push("", "Σαρώθηκε με GreenLens");

    return lines.join("\n");
  }

  async function share() {
    const text = buildShareText();

    if (isApp) {
      try {
        const { shareText } = await import("../native/device");
        await shareText(productName?.trim() || "GreenLens", `${text}\nΣάρωσε κι εσύ: ${GREENLENS_URL}`);
        return;
      } catch { /* fall through to the clipboard */ }
    }

    // navigator.share must be called directly from the click handler,
    // otherwise iOS Safari blocks it as a non-user gesture.
    if (!isApp && typeof navigator !== "undefined" && navigator.share) {
      try {
        // The link goes inside `text`, not in a separate `url` field: many
        // targets (WhatsApp, Messenger, some Android apps) send only the
        // `url` when both are present and silently drop the scan summary.
        await navigator.share({
          title: productName?.trim() || "GreenLens",
          text: `${text}\nΣάρωσε κι εσύ: ${GREENLENS_URL}`,
        });
        return;
      } catch (error) {
        // The user cancelling the share sheet is not an error.
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    // No native share target to carry a separate `url` field, so the
    // clipboard copy spells it out as its own line — most chat apps
    // auto-link a bare URL once it's pasted in.
    try {
      await navigator.clipboard.writeText(
        `${text}\nΣάρωσε κι εσύ: ${GREENLENS_URL}`,
      );
      setFeedback("Αντιγράφηκε στο πρόχειρο");
    } catch {
      setFeedback("Η κοινοποίηση δεν είναι διαθέσιμη σε αυτή τη συσκευή.");
    }

    setTimeout(() => setFeedback(""), 2500);
  }

  return (
    <div>
      <button
        type="button"
        onClick={share}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-4 text-sm font-semibold text-slate-100 transition active:scale-[0.98]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
        >
          <path d="M12 3v13" />
          <path d="m8 7 4-4 4 4" />
          <path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
        </svg>
        Κοινοποίηση
      </button>

      {feedback && (
        <p
          role="status"
          className="mt-2 text-center text-xs text-slate-400"
        >
          {feedback}
        </p>
      )}
    </div>
  );
}
