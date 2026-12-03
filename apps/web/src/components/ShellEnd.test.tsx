// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';

import ShellEnd from './ShellEnd';

it('holds the first paint, from <head>, until its own marker is parsed', () => {
  render(<ShellEnd />);
  const link = document.head.querySelector('link[rel="expect"]');
  expect(link?.getAttribute('blocking')).toBe('render');
  const href = link?.getAttribute('href') ?? '';
  expect(href.startsWith('#')).toBe(true);
  // an element with no box: the marker draws nothing and has no role
  expect(document.getElementById(href.slice(1))?.tagName).toBe('TEMPLATE');
});
