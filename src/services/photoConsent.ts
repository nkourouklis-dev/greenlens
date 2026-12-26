const CONSENT_KEY = "greenlens.photo-consent.v2";

/** True once the person has agreed to how label photos are used. */
export function hasPhotoConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

export function givePhotoConsent(): void {
  try {
    localStorage.setItem(CONSENT_KEY, new Date().toISOString());
  } catch {
    // Storage unavailable: the question is simply asked again next time.
  }
}

export function revokePhotoConsent(): boolean {
  try {
    localStorage.removeItem(CONSENT_KEY);
    return true;
  } catch {
    return false;
  }
}
