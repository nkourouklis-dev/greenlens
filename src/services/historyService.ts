import { safeHistoryItem } from "./safeHistoryItem";
import type { ScanHistoryItem } from "../types";
import { collapseRepeatedTitle } from "../utils/productTitle";
import { persistHistory } from "./historyStorage";
import { appStorage } from "./appStorage";

// An unavailable storage area must not turn a successful lookup into a 404.
let temporaryResult: ScanHistoryItem | undefined;
export function showResult(item: ScanHistoryItem) {
  temporaryResult = saveHistoryItem(item) ? undefined : { ...item, temporary: true };
}

const HISTORY_KEY =
  "greenlens.scan-history.v1";

const MAX_STORAGE_IMAGE_SIZE = 800;
const STORAGE_IMAGE_QUALITY = 0.55;

// Raised from 2200 alongside the higher-resolution camera capture request
// (CameraContext.tsx) — a bottleneck here would just re-discard the detail
// the higher-res capture now provides, defeating that fix for small print
// like ingredient lists.
const MAX_OCR_IMAGE_SIZE = 3200;
const OCR_IMAGE_QUALITY = 0.9;

function readHistory(): ScanHistoryItem[] {
  try {
    const storedHistory =
      appStorage.getItem(HISTORY_KEY);

    if (!storedHistory) {
      return [];
    }

    const parsedHistory: unknown =
      JSON.parse(storedHistory);

    // Titles saved before composeDisplayTitle existed can say the brand
    // twice ("LURPAK LURPAK"); every read cleans them, and the next write
    // stores the cleaned title.
    return Array.isArray(parsedHistory)
      ? (parsedHistory as ScanHistoryItem[]).flatMap(item => {
          if (!item || typeof item.id !== "string" || typeof item.barcode !== "string") return [];
          try { return [safeHistoryItem(item)]; } catch { return []; }
        }).map((item) =>
          typeof item.productName === "string"
            ? { ...item, productName: collapseRepeatedTitle(item.productName) }
            : item,
        )
      : [];
  } catch {
    return [];
  }
}

export function getHistory(): ScanHistoryItem[] {
  return readHistory().sort(
    (firstItem, secondItem) =>
      new Date(secondItem.scannedAt).getTime() -
      new Date(firstItem.scannedAt).getTime(),
  );
}

export function getHistoryItem(
  id: string,
): ScanHistoryItem | undefined {
  if (temporaryResult?.id === id) return temporaryResult;
  return readHistory().find(
    (item) => item.id === id,
  );
}

function writeHistory(
  history: ScanHistoryItem[],
  currentId: string | null,
): boolean {
  return persistHistory(history, currentId, (json) =>
    appStorage.setItem(HISTORY_KEY, json),
  );
}

export function saveHistoryItem(
  item: ScanHistoryItem,
): boolean {
  return writeHistory([item, ...readHistory()], item.id);
}

export function updateHistoryItem(
  id: string,
  update: Partial<ScanHistoryItem>,
): boolean {
  const history = readHistory();

  const index = history.findIndex(
    (item) => item.id === id,
  );

  if (index < 0) {
    return false;
  }

  history[index] = {
    ...history[index],
    ...update,
  };

  return writeHistory(history, id);
}

export function deleteHistoryItem(
  id: string,
): boolean {
  const history = readHistory().filter(
    (item) => item.id !== id,
  );

  return writeHistory(history, null);
}

export function clearHistory(): boolean {
  try {
    temporaryResult = undefined;
    appStorage.removeItem(HISTORY_KEY);

    return true;
  } catch {
    return false;
  }
}

export function getStorageUsage(): {
  items: number;
  approximateKb: number;
} {
  let stored = "";
  try { stored = appStorage.getItem(HISTORY_KEY) ?? ""; } catch { /* unavailable */ }

  return {
    items: readHistory().length,
    approximateKb: Math.round(
      stored.length / 1024,
    ),
  };
}

export async function compressImageForStorage(
  file: File,
): Promise<string> {
  return resizeImage(
    file,
    MAX_STORAGE_IMAGE_SIZE,
    STORAGE_IMAGE_QUALITY,
  );
}

export async function prepareImageForOcr(
  file: File,
): Promise<string> {
  return resizeImage(
    file,
    MAX_OCR_IMAGE_SIZE,
    OCR_IMAGE_QUALITY,
  );
}

/**
 * A photo an iPhone saved in Apple's own format.
 *
 * Safari decodes these because iOS does, and picking a photo there usually
 * hands over a JPEG anyway — so this only bites on the desktop path added
 * for working at a computer: a .heic copied off a phone, opened in Chrome,
 * which has no decoder for it and fails with nothing to act on.
 *
 * Checked by extension as well as type because the file picker often
 * reports an empty type for HEIC.
 */
function isAppleImageFormat(file: File): boolean {
  return (
    /^image\/hei[cf]/i.test(file.type) ||
    /\.hei[cf]$/i.test(file.name)
  );
}

async function resizeImage(
  file: File,
  maximumSize: number,
  quality: number,
): Promise<string> {
  // Caught before the decode rather than after, so the message can say what
  // to do instead of only that something went wrong.
  if (isAppleImageFormat(file)) {
    throw new Error(
      "Η φωτογραφία είναι σε μορφή HEIC, που δεν διαβάζεται σε αυτόν τον browser. Τράβηξέ την μέσα από την εφαρμογή, ή στο iPhone: Ρυθμίσεις → Κάμερα → Μορφές → «Μέγιστη συμβατότητα».",
    );
  }

  const sourceUrl =
    URL.createObjectURL(file);

  try {
    const image =
      await loadImage(sourceUrl);

    const scale = Math.min(
      1,
      maximumSize /
        Math.max(image.width, image.height),
    );

    const targetWidth = Math.max(
      1,
      Math.round(image.width * scale),
    );

    const targetHeight = Math.max(
      1,
      Math.round(image.height * scale),
    );

    const canvas =
      document.createElement("canvas");

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const context =
      canvas.getContext("2d");

    if (!context) {
      throw new Error(
        "Η επεξεργασία της εικόνας δεν είναι διαθέσιμη σε αυτή τη συσκευή.",
      );
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    context.drawImage(
      image,
      0,
      0,
      targetWidth,
      targetHeight,
    );

    return canvas.toDataURL(
      "image/jpeg",
      quality,
    );
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function loadImage(
  source: string,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () =>
      resolve(image);

    image.onerror = () =>
      reject(
        new Error(
          "Η επιλεγμένη εικόνα δεν μπόρεσε να διαβαστεί.",
        ),
      );

    image.src = source;
  });
}

export function findByBarcode(
  barcode: string,
): ScanHistoryItem | undefined {
  const normalized = barcode.trim();

  if (!normalized) {
    return undefined;
  }

  return getHistory().find(
    (item) =>
      item.barcode === normalized,
  );
}