/**
 * Everything the apps do through the phone instead of the browser. Only ever
 * imported dynamically behind `isApp`.
 */
import { App } from "@capacitor/app";
import type { CapacitorBarcodeScannerPlugin } from "@capacitor/barcode-scanner";
import { Camera, type MediaResult } from "@capacitor/camera";
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
import { attachFileStore } from "../services/appStorage";

// Registered by name: the package's own entry pulls a 370 kB browser scanner
// into the app for the sake of a few constants.
const Scanner = registerPlugin<CapacitorBarcodeScannerPlugin>("CapacitorBarcodeScanner");
const ALL_FORMATS = 17;
const BACK_CAMERA = 1;
const PORTRAIT = 1;

const PHOTO_SIDE = 2400;
const PHOTO_QUALITY = 88;

const settingsPath =
  Capacitor.getPlatform() === "ios"
    ? "Ρυθμίσεις > Εφαρμογές > GreenLens > Κάμερα"
    : "Ρυθμίσεις > Εφαρμογές > GreenLens > Άδειες > Κάμερα";

/** The person backed out; nothing went wrong. */
function isCancel(error: unknown): boolean {
  const { code = "", message = "" } = (error ?? {}) as { code?: string; message?: string };
  return code === "OS-PLUG-BARC-0006" || /cancel/i.test(message);
}

function cameraError(error: unknown): Error {
  const { code = "", message = "" } = (error ?? {}) as { code?: string; message?: string };
  const denied =
    code === "OS-PLUG-BARC-0007" || code === "OS-PLUG-CAMR-0003" || /denied|permission|access/i.test(message);
  return new Error(
    denied
      ? `Δεν δόθηκε άδεια για την κάμερα. Άνοιξε ${settingsPath}.`
      : "Η κάμερα δεν άνοιξε. Δοκίμασε ξανά.",
  );
}

/** The phone's own scanner. Null when the person closed it. */
export async function scanBarcode(): Promise<string | null> {
  try {
    const { ScanResult } = await Scanner.scanBarcode({
      hint: ALL_FORMATS,
      scanInstructions: "Βάλε το barcode μέσα στο πλαίσιο",
      scanButton: false,
      cameraDirection: BACK_CAMERA,
      scanOrientation: PORTRAIT,
      cancelButtonAccessibilityLabel: "Κλείσιμο",
      torchButtonOnAccessibilityLabel: "Κλείσιμο φακού",
      torchButtonOffAccessibilityLabel: "Άνοιγμα φακού",
      // Decodes on the phone without Google's scanner, which reports usage.
      android: { scanningLibrary: "zxing" as never },
    });
    const value = ScanResult.trim();
    if (!value) return null;
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    return value;
  } catch (error) {
    if (isCancel(error)) return null;
    throw cameraError(error);
  }
}

async function toFile(media: MediaResult | undefined): Promise<File | null> {
  if (!media?.webPath) return null;
  const blob = await (await fetch(media.webPath)).blob();
  // The plugin's copy is ours to remove; the app keeps its own small one.
  if (media.uri) void Filesystem.deleteFile({ path: media.uri }).catch(() => {});
  return new File([blob], "photo.jpg", { type: blob.type || "image/jpeg" });
}

/** The phone's camera app, which focuses on small print by itself. */
export async function takePhoto(): Promise<File | null> {
  try {
    return await toFile(await Camera.takePhoto({
      quality: PHOTO_QUALITY,
      targetWidth: PHOTO_SIDE,
      targetHeight: PHOTO_SIDE,
      saveToGallery: false,
    }));
  } catch (error) {
    if (isCancel(error)) return null;
    throw cameraError(error);
  }
}

/** The system photo picker: the app only ever sees the photo that was chosen. */
export async function choosePhoto(): Promise<File | null> {
  try {
    const { results } = await Camera.chooseFromGallery({
      quality: PHOTO_QUALITY,
      targetWidth: PHOTO_SIDE,
      targetHeight: PHOTO_SIDE,
    });
    const media = results[0];
    // Never delete here: on some phones this is the person's own original.
    return await toFile(media && { ...media, uri: undefined });
  } catch (error) {
    if (isCancel(error)) return null;
    throw new Error("Η φωτογραφία δεν άνοιξε. Δοκίμασε άλλη.");
  }
}

export async function shareText(title: string, text: string): Promise<void> {
  try {
    await Share.share({ title, text, dialogTitle: "Κοινοποίηση" });
  } catch (error) {
    if (!isCancel(error)) throw error;
  }
}

/** White clock and battery over the dark camera screens, dark elsewhere. */
export function setDarkScreen(dark: boolean): void {
  void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}

// Two files written in turn: if the app is closed halfway through a write,
// the other one still holds the previous history. Kept out of cloud backups,
// as the privacy page promises.
const directory = Directory.LibraryNoCloud;
const files = ["store-a.json", "store-b.json"];

interface Snapshot { seq: number; values: Record<string, string> }

async function readSnapshot(path: string): Promise<Snapshot | null> {
  try {
    const { data } = await Filesystem.readFile({ path, directory, encoding: Encoding.UTF8 });
    const parsed = JSON.parse(data as string) as Snapshot;
    return typeof parsed.seq === "number" && parsed.values ? parsed : null;
  } catch {
    return null;
  }
}

async function openStore(): Promise<void> {
  const found = await Promise.all(files.map(readSnapshot));
  const latest = found.reduce((a, b) => (!a || (b && b.seq > a.seq) ? b : a), null);
  let seq = latest?.seq ?? 0;
  let queued: Record<string, string> | null = null;
  let writing = false;

  attachFileStore(latest?.values ?? {}, async (values) => {
    queued = values;
    if (writing) return;
    writing = true;
    while (queued) {
      const next: Snapshot = { seq: ++seq, values: queued };
      queued = null;
      try {
        await Filesystem.writeFile({
          path: files[seq % 2], directory, encoding: Encoding.UTF8, recursive: true,
          data: JSON.stringify(next),
        });
      } catch (error) {
        console.error("store_write_failed", error);
      }
    }
    writing = false;
  });
}

/** Runs before the first render, so the history is there when a page asks. */
export async function startDevice(): Promise<void> {
  await openStore();

  // Android's back gesture follows the app's own pages, then leaves.
  void App.addListener("backButton", () => {
    if (window.history.state?.idx > 0) window.history.back();
    else if (window.location.pathname !== "/") window.location.replace("/");
    else void App.minimizeApp();
  });
}
