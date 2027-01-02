import { IOS_APP_ASSOCIATION } from '@tvseri.es/constants';

type Component = Readonly<{ '#'?: string; '/'?: string; exclude?: boolean }>;

const COMPONENTS: ReadonlyArray<Component> =
  IOS_APP_ASSOCIATION.applinks.details[0].components;

/** Apple's patterns: `*` any run, `?` one character, `$(digit)` a digit */
const matches = (pattern: string, value: string) =>
  new RegExp(
    `^${pattern
      .split(/(\$\(digit\)|\*|\?)/)
      .map(
        (part) =>
          ({ '?': '.', '*': '.*', '$(digit)': '\\d' })[part] ??
          part.replaceAll(/[^\w/-]/g, String.raw`\$&`),
      )
      .join('')}$`,
  ).test(value);

/**
 * Whether iOS hands a link to the app, by the association file: the first
 * component to match decides
 */
export const opensTheApp = (link: string): boolean => {
  const url = new URL(link, 'https://www.tvseri.es');
  const first = COMPONENTS.find(
    (component) =>
      matches(component['/'] ?? '*', url.pathname) &&
      matches(component['#'] ?? '*', url.hash.slice(1)),
  );
  return first !== undefined && !first.exclude;
};
