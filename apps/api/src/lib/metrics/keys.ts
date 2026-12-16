/**
 * A day's metrics row: the date, then the one split it counts (an API
 * platform or a web-vitals device), then the country. The aggregations write
 * these keys and the dashboard's routes read them, so both build them here.
 */
export const metricsPk = (
  date: string,
  split?: Readonly<{ country?: string; device?: string; platform?: string }>,
): string => {
  let pk = date;
  if (split?.platform) {
    pk += `#P#${split.platform}`;
  }
  if (split?.device) {
    pk += `#D#${split.device}`;
  }
  if (split?.country) {
    pk += `#C#${split.country}`;
  }
  return pk;
};
