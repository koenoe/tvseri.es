/**
 * The instant a unit test's clock starts at (a leap day: the odd day, so a
 * test that only holds on most days fails on it every run, not one run in
 * seven).
 */
export const TEST_CLOCK_START = Date.UTC(2028, 1, 29, 12);

/**
 * Starts each test file's `Date` at `TEST_CLOCK_START`, not the machine's day,
 * and lets it run on, so waits and elapsed times behave as on the real clock. A
 * test's own clock (`vi.useFakeTimers`, `vi.setSystemTime`) overrides it.
 * `TEST_CLOCK=<ISO instant>` starts there instead (to reproduce a failure on a
 * given day); `TEST_CLOCK=real` leaves the real clock alone. Called from a
 * Vitest setup file: each test file gets its own `Date`.
 */
export function pinTestClock(
  setting: string | undefined = process.env.TEST_CLOCK,
): void {
  if (setting === 'real') {
    return;
  }
  const start = setting ? Date.parse(setting) : TEST_CLOCK_START;
  if (Number.isNaN(start)) {
    throw new Error(`TEST_CLOCK is not an instant: ${setting}`);
  }
  const RealDate = Date;
  const offset = start - RealDate.now();
  // A function, not a class: `Date()` without `new` is allowed and returns a string
  const pinned = function (...args: unknown[]) {
    if (!new.target) {
      return new RealDate(RealDate.now() + offset).toString();
    }
    return args.length === 0
      ? new RealDate(RealDate.now() + offset)
      : Reflect.construct(RealDate, args, new.target);
  };
  Object.setPrototypeOf(pinned, RealDate);
  pinned.prototype = RealDate.prototype;
  pinned.now = () => RealDate.now() + offset;
  pinned.parse = RealDate.parse.bind(RealDate);
  pinned.UTC = RealDate.UTC.bind(RealDate);
  globalThis.Date = pinned as unknown as DateConstructor;
}
