/**
The shown value while a batch is in flight or has failed.
*/
export const PLACEHOLDER_UUID = '--------';

const DASHES_STORAGE_KEY = 'uuid-generator:include-dashes';

/**
The two display styles. Named rather than boolean so the call site says what it means.
*/
export type UuidStyle = 'dashed' | 'dashless';

/**
 * Display and copy format are the same: the toggle never separates what the
 * user reads from what lands on the clipboard.
 */
export function formatUuid(uuid: string, style: UuidStyle): string {
  return style === 'dashed' ? uuid : uuid.replaceAll('-', '');
}

/**
The format preference survives reloads; storage denial is not an error.
*/
export function readDashesPreference(): boolean {
  try {
    const raw = localStorage.getItem(DASHES_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // fall through to the default
  }
  return true;
}

export function writeDashesPreference(enabled: boolean): void {
  try {
    localStorage.setItem(DASHES_STORAGE_KEY, String(enabled));
  } catch {
    // the app works without persistence
  }
}
