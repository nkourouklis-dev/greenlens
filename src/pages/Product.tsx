import {
  Camera,
  Flag,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import { supportEmail } from "../config";
import { getHistoryItem } from "../services/historyService";
import { refreshFromCatalogue } from "../services/catalogueRefresh";
import { requestProductRescore } from "../services/analysisClient";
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

// Products already recomputed on opening in this session, so a table the
// reader still cannot use is not retried every time the page is revisited.
const autoRescored = new Set<string>();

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
  const [isRescoring, setIsRescoring] = useState(false);

  const item = getHistoryItem(id);

  // What this phone saved is the result at the time of the scan. The shared
  // catalogue may have moved since (new scoring, corrected list, nutrition
  // found), so opening a product checks it and shows the current answer.
  const savedItem = getHistoryItem(id);
  const savedBarcode = savedItem?.barcode;
  const savedRunning = savedItem?.analysisState;

  useEffect(() => {
    const current = getHistoryItem(id);

    if (!current || !savedBarcode || savedRunning) {
      return;
    }

    let cancelled = false;

    void refreshFromCatalogue(current).then((updated) => {
      if (updated && !cancelled) {
        setRefreshed((count) => count + 1);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id, savedBarcode, savedRunning]);

  // A score that says the nutrition table went unused is recomputed from the
  // text on file, once per visit, without being asked: a reader fix or a
  // photo added since may well have changed the answer, and the user should
  // not have to know a button exists. Quiet when nothing changes.
  const needsNutritionRescore =
    savedItem?.analysis?.score?.notices?.some((notice) =>
      NUTRITION_UNUSED_CODES.has(notice.code),
    ) === true;

  useEffect(() => {
    if (
      !savedBarcode ||
      savedRunning ||
      !needsNutritionRescore ||
      autoRescored.has(savedBarcode)
    ) {
      return;
    }

    autoRescored.add(savedBarcode);
    void rescoreNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, savedBarcode, savedRunning, needsNutritionRescore]);

  async function rescoreNow() {
    const current = getHistoryItem(id);

    if (!current?.barcode || isRescoring) {
      return;
    }

    setIsRescoring(true);

    try {
      if ((await requestProductRescore(current.barcode)) === true) {
        const latest = getHistoryItem(id);

        if (latest) {
          await refreshFromCatalogue(latest);
        }

        setRefreshed((count) => count + 1);
      }
    } finally {
      setIsRescoring(false);
    }
  }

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
              className="h-28 w-24 shrink-0 rounded-2xl border border-line-subtle bg-white object-contain p-1 shadow-md"
            />
          )}

          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-3 text-2xl font-extrabold leading-tight tracking-tight">
              {nameWithoutBrand || fullName || "Νέο προϊόν"}
            </h1>

            <p className="mt-1 text-sm text-slate-400">
              {[brand, categoryChip, item.barcode].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="space-y-4 px-4 pt-4">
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
            onRescore={() => void rescoreNow()}
            isRescoring={isRescoring}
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

        <ShareScanButton
          productName={item.productName}
          barcode={item.barcode}
          score={item.analysis?.score?.score}
          band={score.score != null ? score.band : null}
          category={categoryChip}
          // The reviewed catalogue copy (same text as the "Με μια ματιά"
          // card and the admin editor) is the source of truth; only a
          // record saved before executiveSummary existed falls back to the
          // raw per-scan AI fields.
          summary={
            record?.executiveSummary?.overallVerdict ||
            (category === "nutrition"
              ? record?.nutritionAnalysis?.structured.summary
              : category === "chemical_composition"
                ? record?.chemicalAnalysis?.structured.summary
                : record?.structured?.summary)
          }
          positives={
            record?.executiveSummary?.highlights?.length
              ? record.executiveSummary.highlights
              : category === "nutrition"
                ? record?.nutritionAnalysis?.structured.positives
                : category === "chemical_composition"
                  ? record?.chemicalAnalysis?.structured.positives
                  : record?.structured?.positives
          }
          attentionItems={
            record?.executiveSummary?.watchOutFor?.length
              ? record.executiveSummary.watchOutFor
              : category === "nutrition"
                ? record?.nutritionAnalysis?.structured.attentionItems
                : category === "chemical_composition"
                  ? record?.chemicalAnalysis?.structured.attentionItems
                  : record?.structured?.attentionItems
          }
          allergens={
            record?.allergenNotice?.labels ??
            (category === "ingredients"
              ? record?.structured?.potentialAllergens
              : undefined)
          }
        />

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate("/scan")}
            className="h-12 rounded-full border border-slate-700 font-semibold"
          >
            Νέα σάρωση
          </button>

          <button
            type="button"
            onClick={() => navigate("/history")}
            className="h-12 rounded-full border border-slate-700 font-semibold"
          >
            Ιστορικό
          </button>
        </div>

        <a
          href={`mailto:${supportEmail}?subject=${encodeURIComponent(
            `GreenLens: διόρθωση για ${item.barcode}`,
          )}&body=${encodeURIComponent(
            `Προϊόν: ${item.productName ?? "χωρίς όνομα"}\nBarcode: ${item.barcode}\n\nΤι δεν είναι σωστό:\n`,
          )}`}
          className="flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-accent-soft"
        >
          <Flag size={16} aria-hidden />
          Κάτι δεν είναι σωστό; Πες το μας
        </a>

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
  onRescore: () => void;
  isRescoring: boolean;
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
        <p className="text-sm leading-6 text-amber-50">
          {props.score.insufficientDataReasons.join(" ")}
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

  // The counts under the score come from the worker's own severity split
  // when it sent one; a scan without it (nutrition-only, older records)
  // falls back to the ratings, where "caution" is the only flagged tier.
  const severityTotal =
    executiveSummary.safeIngredients +
    executiveSummary.cautionIngredients +
    executiveSummary.highImpactIngredients;

  const counts =
    severityTotal > 0
      ? {
          clean: executiveSummary.safeIngredients,
          caution: executiveSummary.cautionIngredients,
          flagged: executiveSummary.highImpactIngredients,
        }
      : {
          clean: groups.good.length + groups.neutral.length,
          caution: groups.caution.length,
          flagged: 0,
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
        bars={subScoresFor(props.score, ingredientInsights)}
        counts={counts}
        analysedCount={itemCount}
        partialNote={
          props.score.notices?.some(
            (notice) => notice.code === "partial_no_nutrition",
          )
            ? "Μερική βαθμολογία, έως 65: λείπει ο διατροφικός πίνακας"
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

          <ExecutiveSummaryCard summary={executiveSummary} />

          {summary && (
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
        onRescore={props.onRescore}
        isRescoring={props.isRescoring}
      />

      <AllergenNoticeCard notice={allergenNotice} />

      <NutritionFactsTable evaluation={props.score.nutritionEvaluation} />

      <section>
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
      </section>
    </>
  );
}

