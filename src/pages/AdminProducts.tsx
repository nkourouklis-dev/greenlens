import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Gauge,
} from "lucide-react";
import AdminGate from "../components/AdminGate";
import AdminPhotoThumbnail from "../components/AdminPhotoThumbnail";
import { AssistantReportPanel } from "../components/AdminAssistantPanel";
import {
  backfillProductBrands,
  getAdminUsage,
  listAdminProducts,
  rescoreUnverifiedBatch,
  type AdminProductListItem,
  type AdminUsage,
} from "../services/adminProductsClient";

interface StatusOption {
  value: string | undefined;
  label: string;
}

const STATUS_OPTIONS: StatusOption[] = [
  { value: undefined, label: "Όλα" },
  { value: "draft", label: "Draft" },
  { value: "ai_generated", label: "AI" },
  { value: "verified", label: "Verified" },
  { value: "needs_review", label: "Needs review" },
];

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-500/15 text-slate-300",
  ai_generated: "bg-blue-500/15 text-blue-300",
  verified: "bg-emerald-500/15 text-emerald-300",
  needs_review: "bg-amber-500/15 text-amber-300",
};

function statusLabel(status: string): string {
  return (
    STATUS_OPTIONS.find((option) => option.value === status)
      ?.label ?? status
  );
}

function AdminProductsContent() {
  const navigate = useNavigate();

  const [status, setStatus] = useState<string | undefined>(
    undefined,
  );
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [brandStatus, setBrandStatus] = useState("");
  const [isFillingBrands, setIsFillingBrands] = useState(false);
  const [rescoreStatus, setRescoreStatus] = useState("");
  const [isRescoringAll, setIsRescoringAll] = useState(false);

  const [items, setItems] = useState<AdminProductListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(24);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // An alarm nobody is shown is not an alarm: the usage warning is raised
  // here, on the screen the admin actually opens, not only on its own page.
  const [usage, setUsage] = useState<AdminUsage | null>(null);

  useEffect(() => {
    let cancelled = false;

    getAdminUsage()
      .then((result) => {
        if (!cancelled) {
          setUsage(result);
        }
      })
      .catch(() => {
        // Silent: a catalogue that loads is worth more than a warning
        // about a counter, and the usage page reports its own failures.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounce the barcode search box before it drives a request.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");

    listAdminProducts({ status, search, page })
      .then((result) => {
        if (cancelled) {
          return;
        }

        setItems(result.items);
        setTotalCount(result.totalCount);
        setPageSize(result.pageSize);
      })
      .catch((caughtError) => {
        if (cancelled) {
          return;
        }

        setLoadError(
          caughtError instanceof Error
            ? caughtError.message
            : "Η λίστα προϊόντων δεν φορτώθηκε.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [status, search, page]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Batches of ten until none are left: each product is one paid vision call
  // on its stored front photo, so it stops at the first error or refusal.
  async function fillBrands() {
    setIsFillingBrands(true);
    setBrandStatus("Διαβάζω επωνυμίες…");

    let found = 0;

    try {
      for (;;) {
        const batch = await backfillProductBrands();

        found += batch.found;

        setBrandStatus(
          `${found} επωνυμίες βρέθηκαν, απομένουν ${batch.remaining}…`,
        );

        if (batch.remaining === 0 || batch.processed === 0) {
          setBrandStatus(`Τέλος: ${found} επωνυμίες συμπληρώθηκαν.`);
          break;
        }
      }
    } catch (caughtError) {
      setBrandStatus(
        caughtError instanceof Error
          ? caughtError.message
          : "Η συμπλήρωση επωνυμιών απέτυχε.",
      );
    } finally {
      setIsFillingBrands(false);
    }
  }

  // Every product that is not verified: rescored from its stored text, with
  // the suggested copy applied to its fields (hand-written copy is left
  // alone). Statuses are kept; a refusal or error stops the loop.
  async function rescoreAllUnverified() {
    setIsRescoringAll(true);
    setRescoreStatus("Επανυπολογισμός…");

    let rescored = 0;
    const skipped: string[] = [];
    let after = "";

    try {
      for (;;) {
        const batch = await rescoreUnverifiedBatch(after);

        rescored += batch.rescored;
        skipped.push(...batch.skipped);

        setRescoreStatus(
          `${rescored} έγιναν, απομένουν ${batch.remaining}…`,
        );

        if (batch.nextAfter === null) {
          break;
        }

        after = batch.nextAfter;
      }

      setRescoreStatus(
        `Τέλος: ${rescored} επανυπολογίστηκαν` +
          (skipped.length > 0
            ? `, ${skipped.length} δεν άλλαξαν (${skipped.join(", ")})`
            : "."),
      );
    } catch (caughtError) {
      setRescoreStatus(
        caughtError instanceof Error
          ? caughtError.message
          : "Ο μαζικός επανυπολογισμός απέτυχε.",
      );
    } finally {
      setIsRescoringAll(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas px-4 pb-28 pt-5 text-ink">
      <section className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Προϊόντα</h1>

          <button
            type="button"
            onClick={() => navigate("/admin/capture")}
            className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-on-accent"
          >
            <Camera size={16} />
            Λήψη
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void fillBrands()}
            disabled={isFillingBrands}
            className="h-10 shrink-0 rounded-xl border border-slate-700 px-3 text-sm font-semibold disabled:opacity-50"
          >
            Συμπλήρωση επωνυμιών
          </button>

          {brandStatus && (
            <p role="status" className="text-xs text-slate-400">
              {brandStatus}
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void rescoreAllUnverified()}
            disabled={isRescoringAll}
            className="h-10 shrink-0 rounded-xl border border-slate-700 px-3 text-sm font-semibold disabled:opacity-50"
          >
            Επανυπολογισμός μη verified
          </button>

          {rescoreStatus && (
            <p role="status" className="text-xs text-slate-400">
              {rescoreStatus}
            </p>
          )}
        </div>

        {usage && usage.level !== "ok" && (
          <button
            type="button"
            onClick={() => navigate("/admin/usage")}
            className={`mt-3 flex w-full items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold leading-5 ${
              usage.level === "over"
                ? "border-red-500/40 bg-red-950/40 text-red-100"
                : "border-amber-500/40 bg-amber-950/40 text-amber-100"
            }`}
          >
            <Gauge size={16} className="shrink-0" />
            {usage.level === "over"
              ? "Οι σαρώσεις είναι σε παύση: εξαντλήθηκε ένα όριο χρήσης."
              : "Ένα όριο χρήσης πέρασε το 80%. Στο 100% οι σαρώσεις σταματούν."}
          </button>
        )}

        {/* The refusals log and the meter, kept beside the catalogue rather
            than buried: a scan the app would not score, and what a scan
            costs, are the two things the catalogue cannot show you. */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => navigate("/admin/scan-failures")}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-line text-sm font-semibold text-ink-muted"
          >
            <AlertTriangle size={15} />
            Αναφορές και αποτυχίες
          </button>

          <button
            type="button"
            onClick={() => navigate("/admin/usage")}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-line text-sm font-semibold text-ink-muted"
          >
            <Gauge size={15} />
            Χρήση
          </button>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => {
                setStatus(option.value);
                setPage(1);
              }}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
                status === option.value
                  ? "bg-accent text-on-accent"
                  : "border border-line bg-surface text-ink-muted"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          inputMode="numeric"
          value={searchInput}
          onChange={(event) =>
            setSearchInput(event.target.value)
          }
          placeholder="Αναζήτηση barcode..."
          className="mt-3 h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink outline-none transition placeholder:text-ink-faintest focus:border-accent focus:ring-2 focus:ring-accent/20"
        />

        <div className="mt-3">
          <AssistantReportPanel />
        </div>

        {loadError && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-sm leading-5 text-red-100"
          >
            {loadError}
          </p>
        )}

        {isLoading ? (
          <p className="mt-6 text-sm text-ink-faint">
            Φόρτωση...
          </p>
        ) : items.length === 0 ? (
          <p className="mt-6 text-sm text-ink-faint">
            Δεν βρέθηκαν προϊόντα.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map((item) => (
              <button
                key={item.barcode}
                type="button"
                onClick={() =>
                  navigate(
                    `/admin/products/${encodeURIComponent(item.barcode)}`,
                  )
                }
                className="flex flex-col items-start gap-2 rounded-3xl border border-line-subtle bg-surface/70 p-3 text-left active:scale-[0.98]"
              >
                <AdminPhotoThumbnail
                  r2Key={item.thumbnailR2Key}
                  alt={item.barcode}
                  className="h-24 w-full rounded-xl object-cover"
                />

                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[item.status] ?? "bg-surface-muted text-ink-faint"}`}
                >
                  {statusLabel(item.status)}
                </span>

                <p className="w-full truncate text-sm font-bold text-ink">
                  {item.productName || (
                    <span className="font-normal italic text-ink-faint">
                      Χωρίς όνομα
                    </span>
                  )}
                </p>

                <p className="-mt-1.5 w-full truncate font-mono text-xs text-ink-muted">
                  {item.barcode}
                </p>

                <p className="text-xs text-ink-faint">
                  {item.category ?? "—"} · {item.scanCount}{" "}
                  σαρώσεις
                </p>
              </button>
            ))}
          </div>
        )}

        {!isLoading && items.length > 0 && (
          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.max(1, current - 1))
              }
              disabled={page <= 1}
              className="flex h-11 items-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-ink-muted disabled:cursor-not-allowed disabled:text-ink-faintest"
            >
              <ChevronLeft size={16} />
              Προηγούμενη
            </button>

            <p className="text-sm text-ink-faint">
              Σελίδα {page} από {totalPages}
            </p>

            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.min(totalPages, current + 1),
                )
              }
              disabled={page >= totalPages}
              className="flex h-11 items-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-ink-muted disabled:cursor-not-allowed disabled:text-ink-faintest"
            >
              Επόμενη
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

export default function AdminProducts() {
  return (
    <AdminGate>
      <AdminProductsContent />
    </AdminGate>
  );
}
