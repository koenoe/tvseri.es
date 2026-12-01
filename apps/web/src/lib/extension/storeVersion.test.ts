import { describe, expect, it } from 'vitest';

import { storeVersionOf } from './storeVersion';

/** The Store listing's Details, as chromewebstore.google.com serves them (1 Dec 2026) */
const DETAILS =
  '<ul class="TKAMQe"><li class="MqICNe ecmXy"><div class="QDHp8e">Version</div><div class="nBZElf">0.3.2</div></li><li class="MqICNe uBIrad"><div class="QDHp8e">Updated</div><div>November 29, 2026</div></li></ul>';

describe('storeVersionOf', () => {
  it('reads the published version from the listing’s details', () => {
    expect(storeVersionOf(DETAILS)).toBe('0.3.2');
  });

  it('reads nothing from a page without one', () => {
    expect(storeVersionOf('<html><body>Sign in</body></html>')).toBeNull();
  });

  it('reads nothing that isn’t a version', () => {
    expect(
      storeVersionOf(
        '<div class="QDHp8e">Version</div><div class="nBZElf">Varies</div>',
      ),
    ).toBeNull();
  });
});
