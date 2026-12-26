import { useState } from "react";
import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import PhotoCapture from "../components/PhotoCapture";
import {
  saveIngredientsDraft,
  saveOcrDraft,
} from "../services/captureDraftService";
import {
  compressImageForStorage,
  prepareImageForOcr,
  updateHistoryItem,
  getHistoryItem,
} from "../services/historyService";
import { extractOcr } from "../services/ocrClient";
export default function IngredientsPhoto() {
  const [searchParams] =
    useSearchParams();

  const navigate = useNavigate();

  const barcode =
    searchParams.get("barcode") ?? "";

  // Set when this photo is the missing half of an existing analysis.
  const mergeInto =
    searchParams.get("mergeInto") ?? undefined;

  // What the photo is wanted for when it completes an existing analysis.
  const wantsNutrition = searchParams.get("for") === "nutrition";

  const [error, setError] =
    useState("");

  const [isSaving, setIsSaving] =
    useState(false);

  async function readIngredients(
    file: File,
  ) {
    setError("");
    setIsSaving(true);

    try {
      const productId =
        crypto.randomUUID();

      const [
        storageImage,
        ocrImage,
      ] = await Promise.all([
        compressImageForStorage(file),
        prepareImageForOcr(file),
      ]);

      saveIngredientsDraft(
        barcode,
        storageImage,
      );

      const result = await extractOcr(
        ocrImage,
        barcode,
        productId,
        wantsNutrition ? "nutrition" : undefined,
      );

      // The photo that completes an existing analysis goes straight into it:
      // there is no front photo left to take, and the review screen is built
      // around an ingredient list this photo usually is not. The analysis
      // page that follows is the confirmation — it shows the new score.
      if (mergeInto) {
        const current = getHistoryItem(mergeInto);
        const previous = current?.userCorrectedText || current?.ocrRawText;
        if (!current || !updateHistoryItem(mergeInto, {
          privateScan: true,
          reviewed: false,
          dataSource: undefined,
          extraLabelTexts: [...new Set([previous, ...(current.extraLabelTexts ?? [])].filter((t): t is string => !!t))].slice(0, 3),
          ocrRawText: result.rawText,
          userCorrectedText: result.rawText,
          ocrConfidence: result.confidence,
          ocrLabelType: result.labelType,
          categoryOverride: undefined,
          mergeWithStored: !previous && !current.privateScan,
        })) throw new Error("Δεν αποθηκεύτηκε η νέα φωτογραφία. Έλεγξε τον χώρο στη συσκευή.");

        navigate(`/product/${encodeURIComponent(mergeInto)}/analysis`);

        return;
      }

      // Preserve precautionary statements and claims outside the ingredient block.
      saveOcrDraft(productId, { barcode, image: storageImage, result });

      navigate(
        `/ingredients-review/${productId}`,
      );
    } catch (readError) {
      setError(
        readError instanceof Error
          ? readError.message
          : "Δεν ήταν δυνατή η ανάγνωση της ετικέτας.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main>
      <PhotoCapture
        step={mergeInto ? undefined : 1}
        stepCount={mergeInto ? undefined : 3}
        barcode={barcode || undefined}
        title={
          wantsNutrition
            ? "Φωτογράφισε τον διατροφικό πίνακα"
            : "Φωτογράφισε τα συστατικά"
        }
        description={
          wantsNutrition
            ? "Ο πίνακας «Διατροφικές πληροφορίες / Nutrition facts», συνήθως στο πλάι ή στο πίσω μέρος."
            : "Η λίστα «Ingredients / INCI», συνήθως στο πίσω μέρος της συσκευασίας."
        }
        hint={
          wantsNutrition
            ? "Χωράει ολόκληρος ο πίνακας στο πλαίσιο"
            : "Χωράει όλη η λίστα στο πλαίσιο"
        }
        actionLabel={
          wantsNutrition ? "Ανάγνωση πίνακα" : "Ανάγνωση συστατικών"
        }
        busyLabel="Διαβάζουμε την ετικέτα…"
        icon="list"
        onContinue={readIngredients}
        isSaving={isSaving}
        error={error}
      />
    </main>
  );
}
