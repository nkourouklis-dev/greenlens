import { scoringVersion } from "../../worker/scoringVersion";
import {
  Camera,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import ReportProduct from "../components/ReportProduct";
import { getHistoryItem, updateHistoryItem } from "../services/historyService";
import { refreshFromCatalogue } from "../services/catalogueRefresh";
import {
  deriveAllergenNotice,
  deriveExecutiveSummary,
  deriveIngredientInsights,
} from "../utils/ingredientInsights";
import type {
  ContentCategory,
  IngredientRating,
  ProductAnalysisRecord,
  ScoreBreakdown,
} from "../types";
import { useAnalysisJobs } from "../services/analysisJobs";
import ShareScanButton from "../components/ShareScanButton";
import AllergenNoticeCard from "../components/AllergenNoticeCard";
import ExecutiveSummaryCard from "../components/ExecutiveSummaryCard";
import OffSourceNotice from "../components/OffSourceNotice";
import IngredientCard from "../components/IngredientCard";
import NutritionCard from "../components/NutritionCard";
import SectionDrawer from "../components/SectionDrawer";
import ChemicalCard from "../components/ChemicalCard";
import ScoreBreakdownPanel from "../components/ScoreBreakdownPanel";
import ScoreSummaryCard, { subScoresFor } from "../components/ScoreSummaryCard";
import NutritionFactsTable from "../components/NutritionFactsTable";
import ScoreNoticesCard from "../components/ScoreNoticesCard";

// Records saved before contentCategory existed predate every path except
// ingredients, so a missing field always means "ingredients".
function readContentCategory(
  record: ProductAnalysisRecord,
): ContentCategory {
  return record.contentCategory ?? "ingredients";
}

const sectionTitleByCategory: Record<ContentCategory, string> = {
  ingredients: "Συστατικά",
  nutrition: "Διατροφικά στοιχεία",
  chemical_composition: "Χημική Ανάλυση",
  unknown: "",
};

const NUTRITION_UNUSED_CODES = new Set([
  "nutrition_not_considered",
  "partial_no_nutrition",
]);

export default function Product() {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  // Re-renders this page when a background analysis finishes.
  useAnalysisJobs();

  // Bumped when the saved copy was replaced by the catalogue's newer one.
  const [, setRefreshed] = useState(0);
  const [nameError, setNameError] = useState(false);
  const [staleId, setStaleId] = useState("");

  const item = getHistoryItem(id);

  // What this phone saved is the result at the time of the scan. The shared
  // catalogue may have moved since (new scoring, corrected list, nutrition
  // found), so opening a product checks it and shows the current answer.
  const savedItem = item;
  const savedBarcode = savedItem?.barcode;
  const savedRunning = savedItem?.analysisState;

  useEffect(() => {
    const current = getHistoryItem(id);

    if (!current || !savedBarcode || savedRunning) {
      return;
    }

    let cancelled = false;

    void refreshFromCatalogue(current, () => !cancelled).then((updated) => {
      if (updated && !cancelled) {
        setRefreshed((count) => count + 1);
        setStaleId("");
      }
    }).catch(() => { if (!cancelled) setStaleId(id); });

    return () => {
      cancelled = true;
    };
  }, [id, savedBarcode, savedRunning]);

  const needsNutritionRescore =
    savedItem?.analysis?.score?.notices?.some((notice) =>
      NUTRITION_UNUSED_CODES.has(notice.code),
    ) === true;

  if (!item) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-6 text-ink">
        <section className="mx-auto max-w-md">
          <h1 className="text-2xl font-bold">
            Το προϊόν δεν βρέθηκε
          </h1>

          <button
            type="button"
            onClick={() => navigate("/scan")}
            className="mt-5 h-12 rounded-full bg-emerald-500 px-4 font-bold text-on-accent"
          >
            Νέα σάρωση
          </button>
        </section>
      </main>
    );
  }

  const record = item.analysis;

  const score: ScoreBreakdown = record?.score ?? {
    score: null,
    band: "insufficient_data",
    deductions: [],
    bonuses: [],
    confidence: 0,
    lowConfidenceReason: null,
    insufficientDataReasons: [
      "Δεν υπάρχουν επαρκή δεδομένα για βαθμολογία.",
    ],
    scoringVersion: "unknown",
  };

  // The title is "Brand Name"; with the brand known separately it moves to
  // the line below, so the name is not read twice.
  const brand = item.productBrand?.trim() ?? "";

  const fullName = item.productName ?? "";

  const nameWithoutBrand =
    brand && fullName.toLowerCase().startsWith(brand.toLowerCase())
      ? fullName.slice(brand.length).replace(/^[\s\-–·,:]+/, "")
      : fullName;

  const photoSource =
    item.productPhoto ?? item.ingredientsPhoto ?? "";

  const category = record ? readContentCategory(record) : null;

  const categoryChip = record
    ? category === "ingredients"
      ? record.productType === "food"
        ? "Τρόφιμο"
        : record.productType === "cosmetic"
          ? "Καλλυντικό"
          : "Άγνωστη κατηγορία"
      : sectionTitleByCategory[category!] || "Άγνωστο περιεχόμενο"
    : null;

  return (
    <main className="min-h-screen bg-canvas pb-5 text-ink">
      <section className="mx-auto max-w-md">
        {/* Compact header: a thumbnail beside the name, so the score is on
            screen without scrolling. MobileNav already reserves the row of the
            floating back button above it. */}
        <div className="flex items-start gap-4 px-4 pb-1 pt-2">
          {photoSource && (
            <img
              src={photoSource}
              alt="Φωτογραφία προϊόντος"
              className="h-20 w-20 shrink-0 rounded-2xl border border-line-subtle bg-white object-contain p-1 shadow-md"
            />
          )}

          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-3 break-words text-xl font-extrabold leading-tight tracking-tight">
              {nameWithoutBrand || fullName || "Νέο προϊόν"}
            </h1>

            <p className="mt-1 break-words text-[13px] text-ink-faint">
              {[brand, categoryChip, item.barcode].filter(Boolean).join(" · ")}
            </p>
            {record && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-surface px-2 py-1 text-xs font-semibold text-ink-muted ring-1 ring-line-subtle">
                <span className={item.reviewed ? "h-2 w-2 rounded-full bg-emerald-500" : "h-2 w-2 rounded-full bg-amber-500"} />
                {item.reviewed ? "Έλεγχος από συντάκτη" : item.privateScan ? "Δική σου σάρωση" : item.dataSource === "off" ? "Open Food Facts" : "Χωρίς επιβεβαίωση"}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-4 px-4 pt-4">
        {item.privateScan && !fullName && !item.temporary && record && (
          <form className="rounded-2xl bg-surface p-3" onSubmit={event => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
            const saved = !!name && updateHistoryItem(id, { productName: name });
            setNameError(!saved);
            if (saved) setRefreshed(count => count + 1);
          }}>
            <label htmlFor="private-name" className="text-sm font-bold">Όνομα στο ιστορικό σου (προαιρετικό)</label>
            <div className="mt-2 flex gap-2">
              <input id="private-name" name="name" required maxLength={100} placeholder="π.χ. Μπάρα βρώμης" className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-2 text-base" />
              <button className="rounded-full bg-accent px-3 text-sm font-bold text-on-accent">Αποθήκευση</button>
            </div>
            {nameError && <p role="alert" className="text-sm text-red-100">Το όνομα δεν αποθηκεύτηκε.</p>}
          </form>
        )}
        {score.score !== null && score.scoringVersion !== scoringVersion && <p className="rounded-2xl bg-amber-950 p-3 text-sm text-amber-100">Παλαιότερη μέθοδος βαθμολόγησης. Ο βαθμός μπορεί να αλλάξει στον επανέλεγχο.</p>}
        {item.temporary && <p role="status" className="rounded-2xl bg-amber-950 p-3 text-sm text-amber-100">Το αποτέλεσμα είναι προσωρινό. Δεν υπήρχε χώρος στο ιστορικό.</p>}
        {staleId === id && <p role="status" className="rounded-2xl bg-amber-950 p-3 text-sm text-amber-100">Δεν έγινε ενημέρωση. Βλέπεις αποθηκευμένα στοιχεία{item.lastChecked ? " από " + new Date(item.lastChecked).toLocaleDateString("el-GR") : ""}.</p>}
        {!record && item.analysisState === "running" ? (
          <section
            role="status"
            className="rounded-3xl border border-slate-800 bg-slate-900 shadow-sm p-4"
          >
            <span className="block h-3 w-3 animate-pulse rounded-full bg-emerald-500" />

            <p className="mt-3 font-semibold">Αναλύεται…</p>

            <p className="mt-1 text-sm text-slate-400">
              Θα εμφανιστεί εδώ σε λίγα δευτερόλεπτα. Αν δεν θες να περιμένεις,
              μπορείς να σαρώσεις άλλο προϊόν και θα σε ειδοποιήσουμε όταν
              είναι έτοιμο.
            </p>

            <button
              type="button"
              onClick={() => navigate("/scan")}
              className="mt-4 h-12 w-full rounded-full border border-slate-700 font-semibold"
            >
              Σάρωση άλλου προϊόντος
            </button>
          </section>
        ) : !record ? (
          <section className="rounded-3xl border border-slate-800 bg-slate-900 shadow-sm p-4">
            <p className="font-semibold">
              {item.analysisState === "failed"
                ? "Η ανάλυση δεν ολοκληρώθηκε"
                : "Η ετικέτα αναγνώστηκε"}
            </p>

            <p className="mt-1 text-sm text-slate-400">
              Το προϊόν είναι έτοιμο για ανάλυση.
            </p>

            <button
              type="button"
              onClick={() =>
                navigate(
                  `/product/${id}/analysis`,
                )
              }
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 font-bold text-on-accent shadow-lg shadow-emerald-500/25"
            >
              <RefreshCw size={18} />
              Ανάλυση συστατικών
            </button>
          </section>
        ) : (
          <Result
            record={record}
            score={score}
            onRetakePhoto={() =>
              navigate(
                `/ingredients-photo?barcode=${encodeURIComponent(item.barcode)}`,
              )
            }
            onAddMissingPhoto={() =>
              navigate(
                `/ingredients-photo?barcode=${encodeURIComponent(item.barcode)}&mergeInto=${encodeURIComponent(id)}${needsNutritionRescore ? "&for=nutrition" : ""}`,
              )
            }
          />
        )}

        {item.dataSource === "off" && (
          <OffSourceNotice
            onCorrect={() =>
              navigate(
                `/add-product?barcode=${encodeURIComponent(item.barcode)}&manual=1`,
              )
            }
          />
        )}

        {record && score.score != null && score.scoringVersion === scoringVersion && (
          <ShareScanButton
            productName={item.productName}
            barcode={item.barcode}
            score={score.score}
            band={score.band}
            category={categoryChip}
            allergens={record.allergenNotice?.labels}
            cereals={record.allergenNotice?.cereals}
            traces={record.allergenNotice?.traceLabels}
            conflict={record.allergenNotice?.conflict}
            partial={score.notices?.some(n => n.code.startsWith("partial_") || n.code.endsWith("_not_considered"))}
            reviewed={item.reviewed}
          />
        )}

        {record && <ReportProduct key={item.id} barcode={item.barcode} score={score.score} version={score.scoringVersion} />}

        <p className="pb-3 text-xs leading-5 text-slate-500">
          Η ανάλυση είναι ενημερωτική και δεν
          αποτελεί ιατρική συμβουλή. Οι επιδράσεις
          μπορεί να εξαρτώνται από ποσότητα,
          συχνότητα χρήσης, αλλεργίες και ατομικές
          ανάγκες.{" "}
          <Link to="/about" className="font-semibold text-accent-soft underline underline-offset-2">
            Πώς βαθμολογούμε και πηγές
          </Link>
        </p>
        </div>
      </section>
    </main>
  );
}

function Result(props: {
  record: ProductAnalysisRecord;
  score: ScoreBreakdown;
  onRetakePhoto: () => void;
  onAddMissingPhoto: () => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const category = readContentCategory(props.record);

  if (category === "unknown") {
    return (
      <section className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4">
        <p className="text-sm leading-6 text-amber-50">
          {props.record.unknownCategoryMessage ||
            "Δεν αναγνωρίστηκε ο τύπος περιεχομένου - δοκίμασε να φωτογραφίσεις πιο καθαρά τη λίστα συστατικών/διατροφικό πίνακα."}
        </p>

        <button
          type="button"
          onClick={props.onRetakePhoto}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 font-bold text-on-accent"
        >
          <Camera size={18} />
          Ξαναπροσπάθησε
        </button>
      </section>
    );
  }

  const isInsufficientData =
    props.score.band === "insufficient_data";

  // Single decision point, mirroring the Worker's own gate: a scan either
  // passed the content-sufficiency check (below, full score + verdict) or
  // it didn't (here, only the reason and a retry action) — never both. This
  // used to render the score circle, allergen card, executive summary and
  // score breakdown panel alongside this same message.
  if (isInsufficientData) {
    return (
      <section className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4">
        <p className="mb-1 font-bold text-amber-100">Χωρίς βαθμολογία</p>
        <p className="text-sm leading-6 text-amber-50">
          {props.score.insufficientDataReasons.join(" ")}
        </p>
        <AllergenNoticeCard notice={props.record.allergenNotice ?? null} cosmetic={props.record.productType === "cosmetic"} />

        <button
          type="button"
          onClick={props.onRetakePhoto}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 font-bold text-on-accent"
        >
          <Camera size={18} />
          Ξαναπροσπάθησε
        </button>
      </section>
    );
  }

  const ingredientInsights =
    category === "ingredients"
      ? (props.record.ingredientInsights ??
        (props.record.structured
          ? deriveIngredientInsights(
              props.record.structured,
              props.score,
            )
          : []))
      : [];

  const executiveSummary =
    props.record.executiveSummary ??
    (category === "ingredients" && props.record.structured
      ? deriveExecutiveSummary(
          props.record.structured,
          props.score,
          ingredientInsights,
        )
      : {
          overallVerdict: "",
          safeIngredients: 0,
          cautionIngredients: 0,
          highImpactIngredients: 0,
          highlights: [],
          watchOutFor: [],
        });

  const summary =
    category === "nutrition"
      ? (props.record.nutritionAnalysis?.structured.summary ?? "")
      : category === "chemical_composition"
        ? (props.record.chemicalAnalysis?.structured.summary ?? "")
        : (props.record.structured?.summary ?? "");

  // Declared allergens are shown once, at the top, for every path that can
  // have them. A record saved before the Worker sent the notice gets it
  // derived from the names already stored on the device.
  const allergenNotice =
    props.record.allergenNotice !== undefined
      ? props.record.allergenNotice
      : category === "ingredients"
        ? deriveAllergenNotice(
            (props.record.structured?.ingredientFindings ?? []).map(
              (finding) => finding.ingredientName,
            ),
            props.record.structured?.potentialAllergens ?? [],
          )
        : category === "nutrition"
          ? deriveAllergenNotice(
              (
                props.record.nutritionAnalysis?.structured
                  .nutritionFindings ?? []
              ).map((finding) => finding.nutrient),
            )
          : null;

  const nutritionInsights =
    props.record.nutritionAnalysis?.insights ?? [];

  const chemicalInsights =
    props.record.chemicalAnalysis?.insights ?? [];

  const itemCount =
    category === "ingredients"
      ? ingredientInsights.length
      : category === "nutrition"
        ? nutritionInsights.length
        : chemicalInsights.length;

  type Entry = { rating: IngredientRating; impact: number; node: ReactNode };

  const entries: Entry[] =
    category === "ingredients"
      ? ingredientInsights.map((insight) => ({
          rating: insight.rating,
          impact: insight.scoreImpact,
          node: (
            <IngredientCard key={insight.normalizedName} insight={insight} />
          ),
        }))
      : category === "nutrition"
        ? nutritionInsights.map((insight) => ({
            rating: insight.rating,
            impact: insight.scoreImpact,
            node: (
              <NutritionCard key={insight.normalizedName} insight={insight} />
            ),
          }))
        : chemicalInsights.map((insight) => ({
            rating: insight.rating,
            impact: insight.scoreImpact,
            node: (
              <ChemicalCard key={insight.normalizedName} insight={insight} />
            ),
          }));

  const groups: Record<IngredientRating, Entry[]> = {
    caution: [],
    good: [],
    neutral: [],
  };

  for (const entry of entries) groups[entry.rating].push(entry);
  for (const list of Object.values(groups)) {
    list.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
  }

  const groupOrder: IngredientRating[] = ["caution", "good", "neutral"];

  const counts = {
    clean: groups.good.length + groups.neutral.length,
    caution: groups.caution.length,
  };

  const groupTitle: Record<IngredientRating, string> = {
    caution: "Χρειάζονται προσοχή",
    good: "Θετικά",
    neutral: "Ουδέτερα",
  };

  return (
    <>
      <ScoreSummaryCard
        score={props.score}
        bars={subScoresFor(props.score)}
        warnings={<AllergenNoticeCard notice={allergenNotice} cosmetic={props.record.productType === "cosmetic"} />}
        counts={counts}
        analysedCount={itemCount}
        partialNote={
          props.score.notices?.some(
            (notice) => notice.code === "partial_no_nutrition",
          )
            ? "Μερική βαθμολογία έως 65 • Χωρίς πλήρη πίνακα"
            : props.score.notices?.some(n => n.code === "partial_no_ingredients" || n.code === "ingredients_not_considered")
              ? "Μόνο διατροφικά στοιχεία"
              : null
        }
        detailsOpen={detailsOpen}
        onToggleDetails={() => setDetailsOpen((open) => !open)}
      />

      {detailsOpen && (
        <>
          <ScoreBreakdownPanel
            score={props.score}
            insights={category === "ingredients" ? ingredientInsights : []}
          />

          {props.score.scoringVersion === scoringVersion && (
            <ExecutiveSummaryCard summary={executiveSummary} />
          )}

          {summary && props.score.scoringVersion === scoringVersion && (
            <section className="rounded-3xl border border-slate-800 bg-slate-900 shadow-sm p-4">
              <h2 className="font-bold">Περίληψη</h2>

              <p className="mt-2 text-sm leading-6 text-slate-300">
                {summary}
              </p>
            </section>
          )}
        </>
      )}

      <ScoreNoticesCard
        notices={props.score.notices}
        onAddPhoto={props.onAddMissingPhoto}
      />


      <NutritionFactsTable evaluation={props.score.nutritionEvaluation} />

      {itemCount > 0 && <section>
        <div className="flex items-baseline justify-between px-1">
          <h2 className="font-bold">
            {sectionTitleByCategory[category]}
          </h2>

        </div>

        {/* Attention items stay open and lead; positives and neutrals sit
            in drawers. Positives open by default when nothing needs
            attention, so the section is never a wall of closed drawers. */}
        {groupOrder.map((group) => {
          const list = groups[group];
          if (list.length === 0) return null;

          if (group === "caution") {
            return (
              <div key={group} className="mt-4">
                <h3 className="px-1 text-sm font-bold text-slate-300">
                  {groupTitle[group]} ({list.length})
                </h3>

                <div className="mt-2 space-y-2">
                  {list.map((entry) => entry.node)}
                </div>
              </div>
            );
          }

          return (
            <SectionDrawer
              key={group}
              title={groupTitle[group]}
              count={list.length}
              defaultOpen={
                groups.caution.length === 0 &&
                (group === "good" ||
                  (groups.good.length === 0 && list.length <= 6))
              }
            >
              {list.map((entry) => entry.node)}
            </SectionDrawer>
          );
        })}
      </section>}
    </>
  );
}

