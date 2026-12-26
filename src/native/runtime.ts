/**
 * True in the App Store and Google Play builds (`vite build --mode app`).
 * A build-time constant, so the web bundle carries no native code and the
 * apps carry no admin pages.
 */
export const isApp = import.meta.env.VITE_NATIVE === "1";
