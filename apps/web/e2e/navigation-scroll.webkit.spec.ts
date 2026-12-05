import { historyScrollSuite } from './helpers/historyScrollSuite';

// A tab opening History at the top is no Safari difference (Chromium runs
// it); Back and Forward are, as Safari restores the scroll its own way
historyScrollSuite(390, 844, { tabs: false });
