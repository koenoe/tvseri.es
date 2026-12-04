/**
 * The runtime's own IANA time zone: the viewer's in a browser, UTC on the
 * server. Read it beside `now`, where a render or a command starts, and pass
 * it to the wording and date rules, which never read the runtime's zone
 * themselves (so the API and an app can run them for a member's zone).
 * A zone the runtime can't name falls back to UTC.
 */
let known: Readonly<{ name: string; zone: string }> | null = null;

export function viewerTimeZone(): string {
  const name = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (known?.name !== name) {
    known = { name, zone: usable(name) ? name : 'UTC' };
  }
  return known.zone;
}

const usable = (zone: string | undefined): zone is string => {
  if (!zone) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};
