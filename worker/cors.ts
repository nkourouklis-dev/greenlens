const exactOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  // The bundled pages of the store apps. Matched whole: no port, no subdomain.
  "capacitor://localhost", // iOS
  "https://localhost", // Android
]);

export function isAllowedOrigin(origin: string): boolean {
  if (exactOrigins.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && (url.hostname === "greenlens.stoaops.com" || url.hostname === "greenlens.pages.dev" || url.hostname.endsWith(".greenlens.pages.dev"));
  } catch {
    return false;
  }
}