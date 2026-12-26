import { useState } from "react";
import { barcodeProblem } from "../utils/barcode";

interface ManualBarcodeInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  label?: string;
  hint?: string;
  /** The barcode is being looked up: say so and take no second submit. */
  busy?: boolean;
  autoFocus?: boolean;
}

/**
 * Extracted from Scan.tsx so the admin bulk-capture flow (AdminCapture.tsx)
 * can reuse the exact same validated barcode entry instead of rebuilding
 * it — same digit-only filter, same length cap (matches the backend's
 * 8-14 digit barcode validation range), same Enter-to-submit behaviour.
 * Layout-agnostic on purpose (no outer margin) so each caller controls its
 * own spacing.
 */
export default function ManualBarcodeInput({
  value,
  onChange,
  onSubmit,
  label = "Χειροκίνητη εισαγωγή",
  hint = "Χρησιμοποίησέ την αν η κάμερα δεν αναγνωρίζει το barcode.",
  busy = false,
  autoFocus = false,
}: ManualBarcodeInputProps) {
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    if (busy || !value.trim()) return;

    const found = barcodeProblem(value);
    setProblem(found);

    if (!found) onSubmit(value);
  }

  return (
    <div className="rounded-3xl border border-line-subtle bg-surface/70 p-4">
      <label
        htmlFor="manual-barcode"
        className="text-sm font-semibold text-ink-muted"
      >
        {label}
      </label>

      {hint && (
        <p className="mt-1 text-xs leading-5 text-ink-faint">
          {hint}
        </p>
      )}

      <div className="mt-3 flex gap-2 max-[380px]:flex-col">
        <input
          id="manual-barcode"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={14}
          value={value}
          autoFocus={autoFocus}
          aria-invalid={problem !== null}
          aria-describedby={problem ? "manual-barcode-problem" : undefined}
          onChange={(event) => {
            setProblem(null);
            onChange(event.target.value.replace(/\D/g, ""));
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
          placeholder="π.χ. 5214001318360"
          className="h-12 min-w-0 flex-1 max-[380px]:flex-none rounded-xl border border-line bg-canvas px-3 text-base text-ink outline-none transition placeholder:text-ink-faintest focus:border-accent focus:ring-2 focus:ring-accent/20"
        />

        <button
          type="button"
          onClick={submit}
          disabled={busy || !value.trim()}
          aria-label="Συνέχεια με barcode"
          className="h-12 shrink-0 rounded-full bg-accent px-4 font-bold text-on-accent transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-faint"
        >
          {busy ? "Αναζήτηση…" : "Συνέχεια"}
        </button>
      </div>

      {problem && (
        <p
          id="manual-barcode-problem"
          role="alert"
          className="mt-2 text-sm leading-5 text-red-300"
        >
          {problem}
        </p>
      )}
    </div>
  );
}
