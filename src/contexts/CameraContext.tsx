import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

export interface CapturedPhoto {
  file: File;
  /**
   * Cheap, approximate sharpness signal — never a hard gate. A photo
   * flagged blurry is still usable; the caller just gets to nudge the user
   * toward retaking it before spending an OCR/API call on it.
   */
  isBlurry: boolean;
}

interface CameraContextValue {
  isActive: boolean;
  error: string;
  start: () => Promise<void>;
  stop: () => void;
  /** The live <video> node; changes when it is re-parented between pages. */
  videoElement: HTMLVideoElement | null;
  attachViewport: (node: HTMLDivElement | null) => void;
  /**
   * Captures what is visible in the preview. With `region`, only the part
   * of the preview that element covers is kept (the framing guide of a
   * full-screen camera), so the photo is exactly what the guide showed.
   */
  captureFrame: (region?: Element | null) => Promise<CapturedPhoto | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
}

// Below this, a frame is flagged as likely blurry. Measures variance of the
// gradient magnitude on a coarse grid — a sharp, in-focus label has strong
// edges (high variance); an out-of-focus or motion-blurred shot is closer
// to a flat gradient (low variance). Threshold picked conservatively (only
// flags clearly soft frames) since it isn't calibrated against real device
// cameras — tune if it proves noisy in practice.
const BLUR_VARIANCE_THRESHOLD = 15;
const MAX_CAPTURE_SIDE = 2400;

// Exported so PhotoCapture.tsx can reuse the same gradient-variance metric
// for its live "too far to read" framing hint — same signal, sampled more
// often and at lower resolution while the user is still aiming.
export function estimateSharpness(
  imageData: ImageData,
): number {
  const { data, width, height } = imageData;
  const stride = Math.max(
    1,
    Math.floor(Math.min(width, height) / 200),
  );

  const gray = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return (
      0.299 * data[i] +
      0.587 * data[i + 1] +
      0.114 * data[i + 2]
    );
  };

  let sum = 0;
  let sumSquares = 0;
  let count = 0;

  for (
    let y = stride;
    y < height - stride;
    y += stride
  ) {
    for (
      let x = stride;
      x < width - stride;
      x += stride
    ) {
      const gx = gray(x + 1, y) - gray(x - 1, y);
      const gy = gray(x, y + 1) - gray(x, y - 1);
      const magnitude = Math.sqrt(gx * gx + gy * gy);

      sum += magnitude;
      sumSquares += magnitude * magnitude;
      count += 1;
    }
  }

  if (count === 0) return 0;

  const mean = sum / count;
  return sumSquares / count - mean * mean;
}

// Downscaled thumbnail of exactly what was drawn to the capture canvas,
// logged alongside the geometry that produced it. This is the ground
// truth for "what did the camera actually capture" — independent of what
// OCR reports afterwards, so a bad OCR read can be told apart from a bad
// capture.
const CAPTURE_DEBUG_THUMBNAIL_WIDTH = 240;

function logCaptureDebug(
  sourceCanvas: HTMLCanvasElement,
  geometry: {
    videoWidth: number;
    videoHeight: number;
    displayWidth: number;
    displayHeight: number;
    sourceX: number;
    sourceY: number;
    sourceWidth: number;
    sourceHeight: number;
  },
): void {
  try {
    const thumbnailHeight = Math.round(
      (CAPTURE_DEBUG_THUMBNAIL_WIDTH * sourceCanvas.height) /
        sourceCanvas.width,
    );

    const thumbnailCanvas = document.createElement("canvas");
    thumbnailCanvas.width = CAPTURE_DEBUG_THUMBNAIL_WIDTH;
    thumbnailCanvas.height = thumbnailHeight;

    const thumbnailCtx = thumbnailCanvas.getContext("2d");
    thumbnailCtx?.drawImage(
      sourceCanvas,
      0,
      0,
      CAPTURE_DEBUG_THUMBNAIL_WIDTH,
      thumbnailHeight,
    );

    console.info("camera_capture_debug", {
      ...geometry,
      capturedWidth: sourceCanvas.width,
      capturedHeight: sourceCanvas.height,
      thumbnailDataUrl: thumbnailCanvas.toDataURL("image/jpeg", 0.6),
    });
  } catch (loggingError) {
    console.error("camera_capture_debug_failed", loggingError);
  }
}

export interface SourceRect {
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
  displayWidth: number;
  displayHeight: number;
}

/**
 * Maps what the <video> shows on screen back to raw sensor pixels.
 *
 * The preview crops the feed to fit its box (CSS object-cover, centered);
 * this mirrors that crop. With `region`, the result is narrowed further to
 * the part of the preview that element covers on screen — used by the
 * full-screen capture so only the framing guide's contents are kept.
 * Returns null while the video has no layout or no decoded size.
 */
export function getVisibleSourceRect(
  video: HTMLVideoElement,
  region?: Element | null,
): SourceRect | null {
  const displayWidth = video.clientWidth;
  const displayHeight = video.clientHeight;

  if (
    displayWidth === 0 ||
    displayHeight === 0 ||
    video.videoWidth === 0 ||
    video.videoHeight === 0
  ) {
    return null;
  }

  const videoAspect = video.videoWidth / video.videoHeight;
  const displayAspect = displayWidth / displayHeight;

  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = video.videoWidth;
  let sourceHeight = video.videoHeight;

  if (videoAspect > displayAspect) {
    sourceWidth = video.videoHeight * displayAspect;
    sourceX = (video.videoWidth - sourceWidth) / 2;
  } else if (videoAspect < displayAspect) {
    sourceHeight = video.videoWidth / displayAspect;
    sourceY = (video.videoHeight - sourceHeight) / 2;
  }

  if (region) {
    const videoBox = video.getBoundingClientRect();
    const regionBox = region.getBoundingClientRect();
    const clamp = (value: number, max: number) =>
      Math.min(Math.max(value, 0), max);

    const left = clamp(regionBox.left - videoBox.left, displayWidth);
    const top = clamp(regionBox.top - videoBox.top, displayHeight);
    const right = clamp(regionBox.right - videoBox.left, displayWidth);
    const bottom = clamp(regionBox.bottom - videoBox.top, displayHeight);

    // A guide that is off-screen or collapsed would give an empty crop —
    // fall back to the whole visible preview rather than fail the shot.
    if (right - left >= 8 && bottom - top >= 8) {
      const scale = sourceWidth / displayWidth;
      sourceX += left * scale;
      sourceY += top * scale;
      sourceWidth = (right - left) * scale;
      sourceHeight = (bottom - top) * scale;
    }
  }

  return {
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    displayWidth,
    displayHeight,
  };
}

// `focusMode` is a real, shipping capability (Chrome/Android; part of the
// Media Capture "Image Capture" extensions) but missing from this TS
// version's DOM lib types. An unsupported entry inside `advanced` is
// simply ignored by the browser per spec — never a rejected constraint —
// so requesting it costs nothing on a browser that doesn't understand it.
interface ExtendedTrackConstraintSet
  extends MediaTrackConstraintSet {
  focusMode?: "continuous" | "single-shot" | "manual" | "none";
}

// Continuous autofocus matters most for this stream: it's shared between
// framing a static photo (where the user consciously holds still) and the
// live barcode decode loop below, which needs the lens to keep adjusting
// on its own while frames are captured in quick succession.
const CONTINUOUS_FOCUS: ExtendedTrackConstraintSet = {
  focusMode: "continuous",
};

// Highest-resolution attempt first, then a widely-supported fallback, then
// no resolution constraint at all (today's behaviour) as a last resort.
// "ideal" constraints don't normally throw even when unmet — the browser
// just picks the closest supported resolution — but a small, defensive
// staircase costs nothing and protects against stricter browsers/devices
// that do reject a constraint they can't satisfy.
const CAMERA_CONSTRAINT_ATTEMPTS: MediaStreamConstraints[] = [
  {
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 3840 },
      height: { ideal: 2160 },
      advanced: [CONTINUOUS_FOCUS],
    },
  },
  {
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      advanced: [CONTINUOUS_FOCUS],
    },
  },
  {
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      advanced: [CONTINUOUS_FOCUS],
    },
  },
];

async function requestCameraStream(): Promise<MediaStream> {
  let lastError: unknown = null;

  for (const constraints of CAMERA_CONSTRAINT_ATTEMPTS) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (caughtError) {
      lastError = caughtError;

      // A refusal or a missing camera is not a resolution problem: asking
      // again with smaller constraints only delays the message.
      if (
        caughtError instanceof DOMException &&
        ["NotAllowedError", "SecurityError", "NotFoundError"].includes(
          caughtError.name,
        )
      ) {
        break;
      }
    }
  }

  throw (
    lastError ??
    new Error("Δεν ήταν δυνατή η πρόσβαση στην κάμερα.")
  );
}

/** What went wrong, in words that say what to do about it on this phone. */
function cameraErrorMessage(caughtError: unknown): string {
  const name = caughtError instanceof DOMException ? caughtError.name : "";
  const isIos =
    typeof navigator !== "undefined" &&
    /iPhone|iPad|iPod/.test(navigator.userAgent);

  if (name === "NotAllowedError" || name === "SecurityError") {
    return isIos
      ? "Δεν δόθηκε άδεια για την κάμερα. Άνοιξε Ρυθμίσεις > Εφαρμογές > Safari > Κάμερα και επίλεξε «Να επιτρέπεται», ή πάτα «aA» στη γραμμή διεύθυνσης > Ρυθμίσεις ιστότοπου. Μπορείς και να επιλέξεις φωτογραφία από τη συλλογή."
      : "Δεν δόθηκε άδεια για την κάμερα. Πάτα το εικονίδιο δίπλα στη διεύθυνση > Άδειες > Κάμερα > Να επιτρέπεται. Μπορείς και να επιλέξεις φωτογραφία από τη συλλογή.";
  }

  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "Δεν βρέθηκε κάμερα σε αυτή τη συσκευή. Επίλεξε φωτογραφία από τη συλλογή.";
  }

  if (name === "NotReadableError" || name === "AbortError") {
    return "Η κάμερα χρησιμοποιείται από άλλη εφαρμογή. Κλείσ' την και δοκίμασε ξανά.";
  }

  return "Δεν ήταν δυνατή η πρόσβαση στην κάμερα. Δοκίμασε ξανά ή επίλεξε φωτογραφία από τη συλλογή.";
}

const FRAME_WAIT_TIMEOUT_MS = 1500;
const FRAME_WAIT_STEP_MS = 50;

/**
 * Resolves with the live <video> once it holds a decoded frame and has a
 * layout, or null if that does not happen within FRAME_WAIT_TIMEOUT_MS.
 * The element is re-read on every step because it can be replaced while we
 * wait (it is re-created when the camera viewport changes).
 */
async function waitForVideoFrame(
  videoRef: RefObject<HTMLVideoElement | null>,
): Promise<HTMLVideoElement | null> {
  const deadline = Date.now() + FRAME_WAIT_TIMEOUT_MS;

  for (;;) {
    const video = videoRef.current;

    if (
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.clientWidth > 0 &&
      video.clientHeight > 0
    ) {
      if (video.paused) await video.play().catch(() => {});
      return video;
    }

    if (Date.now() >= deadline) return null;

    await new Promise((resolve) => setTimeout(resolve, FRAME_WAIT_STEP_MS));
  }
}

const CameraContext = createContext<CameraContextValue | null>(null);

export function CameraProvider({ children }: { children: ReactNode }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startingRef = useRef<Promise<void> | null>(null);
  const [videoElement, setVideoElement] =
    useState<HTMLVideoElement | null>(null);

  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const [fallbackNode, setFallbackNode] =
    useState<HTMLDivElement | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState("");

  const attachViewport = useCallback(
    (node: HTMLDivElement | null) => {
      setViewport(node);
    },
    [],
  );

  // If the underlying <video> DOM node is ever (re)created, make sure a
  // stream already in progress is reattached to it instead of being lost.
  const setVideoNode = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    setVideoElement(node);
    if (node && streamRef.current) {
      node.srcObject = streamRef.current;
      node.play().catch(() => {});
    }
  }, []);

  const start = useCallback(async () => {
    // A paused stream (see stop) is switched back on: no new getUserMedia,
    // so no new permission prompt. One whose track was ended by the system
    // (phone locked, app switched) cannot be revived and is asked for again.
    const existing = streamRef.current;

    if (existing) {
      const track = existing.getVideoTracks()[0];

      if (track && track.readyState === "live") {
        existing.getVideoTracks().forEach((t) => {
          t.enabled = true;
        });

        if (videoRef.current) {
          if (videoRef.current.srcObject !== existing) {
            videoRef.current.srcObject = existing;
          }

          await videoRef.current.play().catch(() => {});
        }

        setIsActive(true);
        return;
      }

      existing.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (startingRef.current) {
      return startingRef.current;
    }

    const attempt = (async () => {
      setError("");
      try {
        const stream = await requestCameraStream();

        streamRef.current = stream;

        // Diagnostic-only: confirms what resolution the browser actually
        // granted, since "ideal" constraints are a request, not a
        // guarantee — useful to tell "we asked for 4K and got it" apart
        // from "the device capped us lower" when debugging OCR quality.
        const settings = stream.getVideoTracks()[0]?.getSettings();
        console.info("camera_stream_settings", {
          width: settings?.width ?? null,
          height: settings?.height ?? null,
          facingMode: settings?.facingMode ?? null,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        setIsActive(true);
      } catch (caughtError) {
        console.error("camera_start_failed", caughtError);
        setError(cameraErrorMessage(caughtError));
        setIsActive(false);
      } finally {
        startingRef.current = null;
      }
    })();

    startingRef.current = attempt;
    return attempt;
  }, []);

  // "Stop" pauses: the video track is disabled, which switches the camera
  // hardware (and the browser's recording indicator) off, but the stream and
  // the permission grant are kept. Closing it for real made iPhone Safari and
  // the home-screen app ask for camera access again on every new scan.
  const stop = useCallback(() => {
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = false;
    });

    if (videoRef.current) {
      videoRef.current.pause();
    }

    setIsActive(false);
  }, []);

  const captureFrame = useCallback(async (
    region?: Element | null,
  ): Promise<CapturedPhoto | null> => {
    // The shutter appears as soon as the camera is "active", but a resumed
    // stream or a re-parented <video> (see setVideoNode) needs a moment to
    // decode its first frame. A tap in that window used to fail with "Η λήψη
    // απέτυχε". Wait briefly for a real frame instead of giving up at once.
    const video = await waitForVideoFrame(videoRef);

    // HAVE_CURRENT_DATA (2): the element has decoded at least one frame at
    // the current playback position. Below that, drawImage() would read a
    // black/blank or stale buffer instead of what's actually on screen.
    if (!video) {
      const current = videoRef.current;
      console.error("camera_capture_not_ready", {
        hasVideo: Boolean(current),
        videoWidth: current?.videoWidth ?? 0,
        videoHeight: current?.videoHeight ?? 0,
        readyState: current?.readyState ?? -1,
      });
      return null;
    }

    // The preview crops the raw camera feed to fit its box (CSS
    // object-cover). Capturing the full, uncropped frame here produced a
    // photo that didn't match what the user framed on screen. Mirror the
    // same "cover" crop — centered, filling the displayed box — so the
    // captured photo is exactly what was visible in the preview.
    //
    // clientWidth/clientHeight read 0 when the video isn't laid out in the
    // visible viewport yet (e.g. still attached to the off-screen fallback
    // container). Falling back to the raw sensor size here used to
    // silently disable the crop, so the capture no longer matched the
    // on-screen preview at all — better to fail the capture than to
    // produce a mismatched one.
    const visible = getVisibleSourceRect(video, region);

    if (!visible) {
      console.error("camera_capture_no_layout", {
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
      });
      return null;
    }

    const {
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      displayWidth,
      displayHeight,
    } = visible;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sourceWidth);
    canvas.height = Math.round(sourceHeight);

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(
      video,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    // Cheap enough to run synchronously on the already-drawn frame — no
    // extra capture or network round trip needed just to flag blur.
    const isBlurry =
      estimateSharpness(
        ctx.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        ),
      ) < BLUR_VARIANCE_THRESHOLD;

    // Diagnostic-only: proves what pixels actually reached the canvas,
    // independent of what the OCR step later reports back. Paste
    // thumbnailDataUrl into a browser address bar to view it directly —
    // it's the exact crop drawn above, just downscaled for log size.
    logCaptureDebug(canvas, {
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      displayWidth,
      displayHeight,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
    });

    // A full-resolution iPhone frame at 0.92 can reach the 5 MB server limit
    // and is slow or unreliable to upload over mobile data. 2400 px on the
    // long side is plenty for OCR and keeps the file around 1 MB.
    const longSide = Math.max(canvas.width, canvas.height);
    let output = canvas;
    if (longSide > MAX_CAPTURE_SIDE) {
      const scale = MAX_CAPTURE_SIDE / longSide;
      const scaled = document.createElement("canvas");
      scaled.width = Math.round(canvas.width * scale);
      scaled.height = Math.round(canvas.height * scale);
      const scaledCtx = scaled.getContext("2d");
      if (scaledCtx) {
        scaledCtx.imageSmoothingQuality = "high";
        scaledCtx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
        output = scaled;
      }
    }

    return new Promise((resolve) => {
      output.toBlob(
        (blob) =>
          resolve(
            blob
              ? {
                  file: new File(
                    [blob],
                    "capture.jpg",
                    { type: "image/jpeg" },
                  ),
                  isBlurry,
                }
              : null,
          ),
        "image/jpeg",
        0.88,
      );
    });
  }, []);

  // iOS ends the camera track when the phone locks or the app goes to the
  // background, and Android can pause the video. Coming back to an open camera
  // screen must show a live picture again, not a frozen or black frame.
  useEffect(() => {
    if (!viewport) return;

    const revive = () => {
      if (document.visibilityState !== "visible") return;

      const track = streamRef.current?.getVideoTracks()[0];

      if (!track || track.readyState === "ended") {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        void start();
        return;
      }

      if (videoRef.current?.paused) {
        videoRef.current.play().catch(() => {});
      }
    };

    document.addEventListener("visibilitychange", revive);
    window.addEventListener("pageshow", revive);

    return () => {
      document.removeEventListener("visibilitychange", revive);
      window.removeEventListener("pageshow", revive);
    };
  }, [viewport, start]);

  // The camera is released as soon as a camera page closes (see
  // useCameraViewport) and on app teardown. The browser remembers the
  // grant, so re-opening it later is silent — we just don't hold it.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const portalTarget = viewport ?? fallbackNode;

  return (
    <CameraContext.Provider
      value={{
        isActive,
        error,
        start,
        stop,
        videoElement,
        attachViewport,
        captureFrame,
        videoRef,
      }}
    >
      {children}

      {/* Always-mounted, off-screen home for the video element so it never
          gets destroyed/recreated between pages registering a viewport. */}
      <div
        ref={setFallbackNode}
        aria-hidden
        style={{
          position: "fixed",
          width: 0,
          height: 0,
          overflow: "hidden",
        }}
      />

      {portalTarget &&
        createPortal(
          <video
            ref={setVideoNode}
            autoPlay
            muted
            playsInline
            className="h-full w-full object-cover"
          />,
          portalTarget,
        )}
    </CameraContext.Provider>
  );
}

export function useCamera(): CameraContextValue {
  const ctx = useContext(CameraContext);

  if (!ctx) {
    throw new Error("useCamera must be used within a CameraProvider");
  }

  return ctx;
}

// Convenience hook for pages that show the live camera: registers a
// container as the current video viewport on mount, starts the shared
// stream (a no-op if it is already running), and detaches the viewport
// (without stopping the stream) on unmount.
export function useCameraViewport(enabled = true) {
  const {
    attachViewport,
    start,
    stop,
    isActive,
    error,
    captureFrame,
    videoRef,
    videoElement,
  } = useCamera();

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    attachViewport(containerRef.current);
    start();

    return () => {
      attachViewport(null);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return {
    containerRef,
    isActive,
    error,
    captureFrame,
    start,
    stop,
    videoRef,
    videoElement,
  };
}
