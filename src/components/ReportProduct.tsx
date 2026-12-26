import { useState } from "react";
import { Flag, CheckCircle2 } from "lucide-react";
import { apiBaseUrl, apiConfigurationError, supportEmail } from "../config";
import { reportReasons, type ReportReason } from "../../worker/productReports";

export default function ReportProduct({ barcode, score, version }: { barcode: string; score: number | null; version: string }) {
  const [reason, setReason] = useState<ReportReason>("allergen");
  const [state, setState] = useState<"idle" | "sending" | "failed" | "done">("idle");

  async function send() {
    setState("sending");
    try {
      if (apiConfigurationError) throw new Error();
      const response = await fetch(apiBaseUrl + "/api/report", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode, score, reason, version }), signal: AbortSignal.timeout(12000),
      });
      if (!response.ok || (await response.json()).success !== true) throw new Error();
      setState("done");
    } catch { setState("failed"); }
  }

  if (state === "done") return (
    <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-950 p-4 text-sm font-semibold text-emerald-100">
      <CheckCircle2 size={20} /> Η αναφορά καταχωρίστηκε για έλεγχο.
    </p>
  );
  return (
    <details className="rounded-2xl border border-line-subtle bg-surface px-4">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 text-sm font-semibold text-accent-soft">
        <Flag size={16} aria-hidden /> Αναφορά λάθους
      </summary>
      <label className="block text-sm font-bold">Τι χρειάζεται διόρθωση;
        <select className="mt-2 block h-12 w-full rounded-xl border border-line bg-canvas px-2 text-base font-normal"
          value={reason} onChange={event => setReason(event.target.value as ReportReason)} disabled={state === "sending"}>
          {Object.entries(reportReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <p className="my-3 text-xs leading-5 text-ink-faint">Στέλνουμε μόνο το barcode, τον βαθμό, την έκδοση της μεθόδου και την αιτία που επέλεξες.</p>
      {state === "failed" && <p role="alert" className="mb-3 text-sm text-red-100">Η αποστολή απέτυχε. <a className="underline" href={"mailto:" + supportEmail + "?subject=" + encodeURIComponent("GreenLens " + barcode + " · " + reportReasons[reason])}>Αναφορά με email</a></p>}
      <button type="button" className="mb-4 min-h-11 w-full rounded-full bg-accent font-bold text-on-accent"
        disabled={state === "sending"} onClick={send}>{state === "sending" ? "Αποστολή…" : "Αποστολή αναφοράς"}</button>
    </details>
  );
}
