import type { ScanHistoryItem } from "../types";

/** How many scans are kept, and how many of them keep the photos taken here. */
const STEPS: ReadonlyArray<{ items: number; withPhotos: number }> = [
  { items: 200, withPhotos: 20 },
  { items: 200, withPhotos: 5 },
  { items: 200, withPhotos: 1 },
  { items: 100, withPhotos: 1 },
  { items: 50, withPhotos: 1 },
  { items: 20, withPhotos: 1 },
  { items: 5, withPhotos: 1 },
];

/** Catalogue photos are links and cost nothing; only embedded images are heavy. */
function withoutEmbeddedPhotos(item: ScanHistoryItem): ScanHistoryItem {
  const isEmbedded = (photo: string | undefined) =>
    photo?.startsWith("data:") === true;

  if (!isEmbedded(item.ingredientsPhoto) && !isEmbedded(item.productPhoto)) {
    return item;
  }

  return {
    ...item,
    ...(isEmbedded(item.ingredientsPhoto) ? { ingredientsPhoto: undefined } : {}),
    ...(isEmbedded(item.productPhoto) ? { productPhoto: undefined } : {}),
  };
}

/**
 * Stores the history, giving up the least valuable things first when the
 * phone's quota (about 5 MB) is reached: photos of older scans, then the
 * oldest scans. The item being saved (`currentId`) always keeps everything.
 */
export function persistHistory(
  history: ScanHistoryItem[],
  currentId: string | null,
  write: (json: string) => void,
): boolean {
  const ordered = [...history].sort((a, b) => {
    if (a.id === currentId) return -1;
    if (b.id === currentId) return 1;
    return new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime();
  });

  for (const { items, withPhotos } of STEPS) {
    const kept = ordered
      .slice(0, items)
      .map((item, index) =>
        index < withPhotos ? item : withoutEmbeddedPhotos(item),
      );

    try {
      write(JSON.stringify(kept));
      return true;
    } catch {
      // Over quota: try the next, smaller step.
    }
  }

  return false;
}
