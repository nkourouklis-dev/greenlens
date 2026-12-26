import { useEffect, useRef, useState } from "react";
import {
  startBarcodeLoop,
  type BarcodeLoopControls,
} from "../services/barcodeLoop";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  findByBarcode,
  showResult,
  updateHistoryItem,
} from "../services/historyService";
import { checkCachedProduct } from "../services/analysisClient";
import { buildAnalysisRecord } from "../services/analysisRecord";
import ManualBarcodeInput from "../components/ManualBarcodeInput";
import CameraScreen from "../components/CameraScreen";
import { Barcode, Keyboard, Loader2, ScanLine } from "lucide-react";
import type { ScanHistoryItem } from "../types";
import { isApp } from "../native/runtime";
import { useCameraViewport } from "../contexts/CameraContext";

// How many consecutive frame decodes must agree on the same value before a
// camera-scanned barcode is accepted. A single frame can misread digits
// (e.g. warped/blurred bars) and still land on a value that happens to
// pass EAN-13 checksum validation, so checksum alone can't catch this —
// requiring a short run of identical reads does, at the cost of a few
// extra frames' worth of latency (imperceptible at typical decode rates
// once the barcode is steady in frame).
const REQUIRED_CONSECUTIVE_MATCHES = 3;

export default function Scan() {
  const [params] = useSearchParams();
  const wantsManual = params.get("manual") === "1";
  // The apps scan with the phone's own scanner, so the in-page camera never
  // opens there and this page is what stays behind it.
  const [isPaused, setIsPaused] = useState(isApp || wantsManual);
  const {
    containerRef,
    isActive: isCameraActive,
    error: cameraError,
    start: startCamera,
    stop: stopCamera,
    videoRef,
    videoElement,
  } = useCameraViewport(!isPaused);

  const controlsRef =
    useRef<BarcodeLoopControls | null>(null);

  const decodeStartingRef = useRef(false);
  const detectedRef = useRef(false);
  const scanRunRef = useRef(0);

  // Tracks the current run of consecutive successful decodes that all
  // agree on the same value. A live 1D scan attempts many frames a second;
  // a single misread frame can still pass EAN-13 checksum validation (a
  // corrupted-but-checksum-consistent read), so accepting on the very
  // first decode is not reliable — see REQUIRED_CONSECUTIVE_MATCHES below.
  const pendingBarcodeRef =
    useRef<{ value: string; count: number } | null>(
      null,
    );

  const [barcode, setBarcode] = useState("");
  // Separate from `barcode` on purpose: `barcode` means "a camera scan
  // detected/confirmed this value" and controls the green success card
  // below. Wiring the manual <input> to that same state made it flip to
  // the success-card branch (which unmounts the input) after the very
  // first keystroke, so it looked like the field stopped accepting input.
  const [manualBarcode, setManualBarcode] =
    useState("");
  const [decodeError, setDecodeError] = useState("");

  // Whether the decode loop (not the camera hardware) is actively looking
  // for a barcode. The stream itself is owned by CameraContext and keeps
  // running across the whole flow; this only tracks the scanning loop.
  const [isScanning, setIsScanning] =
    useState(false);

  // Set when the person chose to type the barcode (camera turned off), so
  // "camera off" reads as a choice, not as a camera still starting up.


  // The catalogue is being asked about a barcode. The ref is what stops a
  // second lookup (state is a render late); two would save the scan twice.
  const [isLooking, setIsLooking] = useState(false);
  const lookingRef = useRef(false);
  const mountedRef = useRef(true);
  const scannerOpenRef = useRef(false);

  const navigate = useNavigate();

  const error = decodeError || (!isPaused && cameraError);

  async function startDecoding() {
    if (
      !videoRef.current ||
      decodeStartingRef.current ||
      controlsRef.current
    ) {
      return;
    }

    const scanRun = scanRunRef.current + 1;

    scanRunRef.current = scanRun;
    decodeStartingRef.current = true;
    detectedRef.current = false;
    pendingBarcodeRef.current = null;

    setDecodeError("");
    setBarcode("");
    setIsScanning(true);

    try {
      // The loop only reads frames from the already-playing video (downscaled,
      // see barcodeLoop.ts); stopping it leaves the shared camera stream alone.
      const controls =
        await startBarcodeLoop(
          videoRef.current,
          (scannedBarcode) => {
            if (
              scanRun !== scanRunRef.current ||
              detectedRef.current
            ) {
              return;
            }

            if (!scannedBarcode) {
              return;
            }

            const pending = pendingBarcodeRef.current;

            if (pending && pending.value === scannedBarcode) {
              pending.count += 1;
            } else {
              pendingBarcodeRef.current = {
                value: scannedBarcode,
                count: 1,
              };
            }

            if (
              (pendingBarcodeRef.current?.count ?? 0) <
              REQUIRED_CONSECUTIVE_MATCHES
            ) {
              return;
            }

            setBarcode(scannedBarcode);
            detectedRef.current = true;
            // A short buzz where the browser supports it (Android).
            navigator.vibrate?.(60);

            stopDecoding();
            handleBarcode(scannedBarcode);
          },
        );

      if (scanRun !== scanRunRef.current) {
        controls.stop();
        return;
      }

      controlsRef.current = controls;
    } catch (decodeErr) {
      if (scanRun !== scanRunRef.current) {
        return;
      }

      console.error(decodeErr);

      setDecodeError(
        "Δεν ήταν δυνατή η ανάγνωση από την κάμερα.",
      );

      setIsScanning(false);
    } finally {
      if (scanRun === scanRunRef.current) {
        decodeStartingRef.current = false;
      }
    }
  }

  function stopDecoding() {
    scanRunRef.current += 1;
    decodeStartingRef.current = false;

    controlsRef.current?.stop();
    controlsRef.current = null;

    setIsScanning(false);
  }

  // Explicit in-page toggle ("Διακοπή σάρωσης"): unlike navigating between
  // flow steps, this is a deliberate request to turn the camera off, so it
  // stops the actual hardware, not just the decode loop.
  function pauseScanning() {
    setIsPaused(true);
    stopDecoding();
    stopCamera();
  }

  async function openPhoneScanner() {
    if (scannerOpenRef.current) return;
    scannerOpenRef.current = true;
    setDecodeError("");
    try {
      const { scanBarcode } = await import("../native/device");
      const value = await scanBarcode();
      if (value && mountedRef.current) {
        setManualBarcode(value);
        handleBarcode(value);
      }
    } catch (scanError) {
      if (mountedRef.current) setDecodeError(scanError instanceof Error ? scanError.message : "Δοκίμασε ξανά.");
    } finally {
      scannerOpenRef.current = false;
    }
  }

  async function resumeScanning() {
    if (isApp) return openPhoneScanner();
    setIsPaused(false);
    setDecodeError("");
    if (!isPaused) await startCamera();
  }

  function handleBarcode(value: string) {
    const cleanBarcode = value.trim();

    if (!cleanBarcode) {
      return;
    }

    const previousScan =
      findByBarcode(cleanBarcode);

    // Scanned before on this phone: straight to its result, which checks the
    // catalogue for a newer one by itself (Product.tsx).
    if (previousScan) {
      updateHistoryItem(previousScan.id, {
        scannedAt: new Date().toISOString(),
      });
      navigate(`/product/${previousScan.id}`, { replace: isApp });
      return;
    }

    // Offline, "not found" would be a guess: it would send the person to
    // photograph a product the catalogue may well know.
    if (navigator.onLine === false) {
      setDecodeError(
        "Δεν υπάρχει σύνδεση στο internet. Συνδέσου και πάτα ξανά «Συνέχεια».",
      );
      return;
    }

    void lookUp(cleanBarcode);
  }

  async function lookUp(value: string) {
    if (lookingRef.current) return;

    lookingRef.current = true;
    setIsLooking(true);
    setDecodeError("");

    try {
      await continueWithBarcode(value);
    } catch (err) {
      if (mountedRef.current) setDecodeError(err instanceof Error ? err.message : "Δοκίμασε ξανά.");
    } finally {
      lookingRef.current = false;
      if (mountedRef.current) setIsLooking(false);
    }
  }

  async function continueWithBarcode(value: string) {
    const cleanBarcode = value.trim();

    if (!cleanBarcode) {
      return;
    }

    const cached =
      await checkCachedProduct(cleanBarcode);

    // The person went back while it was being looked up.
    if (!mountedRef.current) {
      return;
    }

    if (
      cached &&
      cached.result.contentCategory !== "unknown"
    ) {
      const id = crypto.randomUUID();

      // Name, photo and ingredient text all come from the catalogue, not
      // from this scan — the point of a cache hit is that nobody has to
      // photograph or retype what someone already contributed.
      const historyItem: ScanHistoryItem = {
        id,
        barcode: cleanBarcode,
        status: "known",
        scannedAt: new Date().toISOString(),
        ...(cached.productName
          ? { productName: cached.productName }
          : {}),
        ...(cached.brand ? { productBrand: cached.brand } : {}),
        ...(cached.photoUrl ? { productPhoto: cached.photoUrl } : {}),
        ...(cached.dataSource ? { dataSource: cached.dataSource } : {}),
        ...(cached.sourceText
          ? {
              ocrRawText: cached.sourceText,
              userCorrectedText: cached.sourceText,
            }
          : {}),
      };

      const analysis = buildAnalysisRecord(
        cached.result,
        id,
        historyItem,
        cached.sourceText,
        [],
        cached.result.score.confidence,
      );

      showResult({
        ...historyItem,
        reviewed: cached.reviewed,
        lastChecked: new Date().toISOString(),
        productId: id,
        analysis,
      });

      navigate(`/product/${id}`, { replace: isApp });
      return;
    }

    navigate(
      `/add-product?barcode=${encodeURIComponent(
        cleanBarcode,
      )}`,
      { replace: isApp },
    );
  }

  // The shared camera stream is started by useCameraViewport(). Once it is
  // ready (or if it was already running from a previous step), (re)start
  // the decode loop. On unmount, only the decode loop is torn down — the
  // stream itself keeps running for the next step in the flow.
  // Re-runs when the <video> node itself changes: the shared element is
  // re-parented into this page's viewport a render after mount, and a
  // decoder bound to the old (detached) node would look at a dead frame.
  useEffect(() => {
    // "Type it" was pressed while the camera was still opening: it must not
    // come on behind the keyboard and wipe what the person was told.
    if (isCameraActive && isPaused) {
      stopCamera();
      return;
    }

    if (isCameraActive && videoElement) {
      stopDecoding();
      startDecoding();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCameraActive, videoElement, isPaused]);

  useEffect(() => {
    mountedRef.current = true;
    if (isApp && !wantsManual) void openPhoneScanner();

    return () => {
      mountedRef.current = false;
      stopDecoding();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <CameraScreen
      viewportRef={containerRef}
      hideVideo={isPaused || !isCameraActive}
      overlay={isPaused ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-white">
          <Barcode size={64} strokeWidth={1.4} className="text-[#82ebbe]" />
          <p className="text-sm text-white/80">Η κάμερα είναι κλειστή</p>
        </div>
      ) : null}
      label={isPaused && !(isApp && !wantsManual) ? "Πληκτρολόγηση" : "Σάρωση barcode"}
      guide="barcode"
      scanning={isScanning && !barcode}
      hint={
        barcode
          ? null
          : isScanning
            ? "Αναζήτηση barcode..."
            : isCameraActive
              ? "Η σάρωση είναι σε παύση"
              : null
      }
      placeholder={
        isCameraActive ? null : (
          <p>
            {cameraError
              ? "Η κάμερα δεν είναι διαθέσιμη. Πληκτρολόγησε το barcode."
              : isPaused
                ? "Η κάμερα είναι κλειστή."
                : "Άνοιγμα κάμερας..."}
          </p>
        )
      }
    >
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/40 p-2.5 text-xs leading-5 text-red-100"
        >
          {error}
        </p>
      )}

      {barcode ? (
        <>
          <div role="status">
            <p className="text-xs font-semibold text-accent-strong">
              {isLooking ? "Το βρήκαμε, ψάχνουμε το προϊόν…" : "Το barcode διαβάστηκε"}
            </p>
            <p className="mt-0.5 break-all text-xl font-bold tabular-nums tracking-wide">
              {barcode}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleBarcode(barcode)}
            disabled={isLooking}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-base font-bold text-on-accent transition active:scale-[0.99] disabled:opacity-70"
          >
            {isLooking && <Loader2 size={18} className="animate-spin" />}
            {isLooking ? "Αναζήτηση…" : "Συνέχεια"}
          </button>

          <button
            type="button"
            onClick={startDecoding}
            disabled={isLooking}
            className="h-11 w-full rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink disabled:opacity-60"
          >
            Νέα σάρωση
          </button>
        </>
      ) : !isPaused && !error ? (
        <>
          <div>
            <h1 className="text-lg font-bold leading-tight">
              Σάρωσε το barcode
            </h1>
            <p className="mt-0.5 text-[13px] leading-5 text-ink-muted [@media(max-height:700px)]:hidden">
              Βάλε το barcode μέσα στο πλαίσιο. Η αναγνώριση γίνεται
              αυτόματα.
            </p>
          </div>

          <button
            type="button"
            onClick={pauseScanning}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink"
          >
            <Keyboard size={16} />
            Πληκτρολόγηση barcode
          </button>
        </>
      ) : (
        <>
          <ManualBarcodeInput
            value={manualBarcode}
            onChange={setManualBarcode}
            onSubmit={handleBarcode}
            label="Γράψε τον αριθμό κάτω από το barcode"
            hint=""
            busy={isLooking}
            autoFocus={isApp ? wantsManual : isPaused}
          />

          <button
            type="button"
            onClick={resumeScanning}
            disabled={isLooking}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink"
          >
            <ScanLine size={16} />
            {cameraError ? "Δοκιμή κάμερας ξανά" : "Σάρωση με κάμερα"}
          </button>
        </>
      )}
    </CameraScreen>
  );
}
