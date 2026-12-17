/**
 * The page's way to an extension, alone in its module: the root layout's
 * hints read it on every navigation (`RouteHints`), so it must not bring the
 * extension's schemas with it.
 */

type SendMessage = (
  extensionId: string,
  message: unknown,
  reply: (answer: unknown) => void,
) => void;

/** Typed by hand, as far as the page uses it: no dependency */
export type ChromeRuntime = Readonly<{
  lastError?: unknown;
  sendMessage: SendMessage;
}>;

/** Only Chromium has one, and only with an extension that lets the page in */
export const readRuntime = (): ChromeRuntime | null => {
  const chrome = (
    globalThis as { chrome?: { runtime?: Partial<ChromeRuntime> } }
  ).chrome;
  const runtime = chrome?.runtime;
  return typeof runtime?.sendMessage === 'function'
    ? (runtime as ChromeRuntime)
    : null;
};
