import { validateProfile, type AreaProfile } from '@access-to-housing-data/core';

const KEY = 'ahd-area-profile';

/** The area's income limits, remembered in this browser only. */
export function loadSavedProfile(): AreaProfile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as AreaProfile;
    return validateProfile(p).length ? null : p;
  } catch {
    return null;
  }
}

export function saveProfile(p: AreaProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(PROFILE_EVENT));
}

/** Fired in this tab when the saved income limits change. */
export const PROFILE_EVENT = 'ahd-profile-saved';

/** base64 SHA-256, used to allow the finder's script in Content-Security-Policy. */
export async function sha256Base64(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
