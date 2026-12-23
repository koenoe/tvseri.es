import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * The series page's, Home's, and Discover & landings' rules and wording, which
 * route handlers (`/api/app/*`) compose into their answers as well as the
 * pages. Each must import in a server context: no `'use client'` file, no
 * React, Next, zustand or Motion, no component or stylesheet anywhere in what
 * it imports at runtime. Type imports are erased, so they don't count.
 */
const MODULES = {
  'components/extension/howItWorksData': () =>
    import('@/components/extension/howItWorksData'),
  'components/extension/howItWorksWords': () =>
    import('@/components/extension/howItWorksWords'),
  'components/remote/keys': () => import('@/components/remote/keys'),
  'lib/account/usernameHint': () => import('@/lib/account/usernameHint'),
  'lib/connections/appAsked': () => import('@/lib/connections/appAsked'),
  'lib/connections/broughtInDays': () =>
    import('@/lib/connections/broughtInDays'),
  'lib/connections/cardWords': () => import('@/lib/connections/cardWords'),
  'lib/connections/connectedAppHref': () =>
    import('@/lib/connections/connectedAppHref'),
  'lib/connections/connectOrder': () =>
    import('@/lib/connections/connectOrder'),
  'lib/connections/copy': () => import('@/lib/connections/copy'),
  'lib/connections/notThisShow': () => import('@/lib/connections/notThisShow'),
  'lib/connections/passHead': () => import('@/lib/connections/passHead'),
  'lib/connections/passVars': () => import('@/lib/connections/passVars'),
  'lib/connections/passWords': () => import('@/lib/connections/passWords'),
  'lib/connections/plexCopy': () => import('@/lib/connections/plexCopy'),
  'lib/connections/plexPassView': () =>
    import('@/lib/connections/plexPassView'),
  'lib/connections/plexWords': () => import('@/lib/connections/plexWords'),
  'lib/connections/review/serviceReview': () =>
    import('@/lib/connections/review/serviceReview'),
  'lib/connections/review/words': () =>
    import('@/lib/connections/review/words'),
  'lib/connections/rowSync': () => import('@/lib/connections/rowSync'),
  'lib/connections/scrobbleWeek': () =>
    import('@/lib/connections/scrobbleWeek'),
  'lib/connections/serviceOrder': () =>
    import('@/lib/connections/serviceOrder'),
  'lib/connections/services/lit': () =>
    import('@/lib/connections/services/lit'),
  'lib/connections/syncState': () => import('@/lib/connections/syncState'),
  'lib/connections/walletOrder': () => import('@/lib/connections/walletOrder'),
  'lib/countries': () => import('@/lib/countries'),
  'lib/discover/country/dotMap/grid': () =>
    import('@/lib/discover/country/dotMap/grid'),
  'lib/discover/country/madeFor': () =>
    import('@/lib/discover/country/madeFor'),
  'lib/discover/countryNames': () => import('@/lib/discover/countryNames'),
  'lib/discover/decade/decadeCopy': () =>
    import('@/lib/discover/decade/decadeCopy'),
  'lib/discover/decade/reason': () => import('@/lib/discover/decade/reason'),
  'lib/discover/duration/durationCursor': () =>
    import('@/lib/discover/duration/durationCursor'),
  'lib/discover/duration/gridShow': () =>
    import('@/lib/discover/duration/gridShow'),
  'lib/discover/endLines': () => import('@/lib/discover/endLines'),
  'lib/discover/format': () => import('@/lib/discover/format'),
  'lib/discover/genre/bestTitle': () =>
    import('@/lib/discover/genre/bestTitle'),
  'lib/discover/genre/genreHero': () =>
    import('@/lib/discover/genre/genreHero'),
  'lib/discover/genreNames': () => import('@/lib/discover/genreNames'),
  'lib/discover/hubCopy': () => import('@/lib/discover/hubCopy'),
  'lib/discover/hubFormat': () => import('@/lib/discover/hubFormat'),
  'lib/discover/hubTileModel': () => import('@/lib/discover/hubTileModel'),
  'lib/discover/hubTiles': () => import('@/lib/discover/hubTiles'),
  'lib/discover/indexCopy': () => import('@/lib/discover/indexCopy'),
  'lib/discover/landingLook': () => import('@/lib/discover/landingLook'),
  'lib/discover/language/language': () =>
    import('@/lib/discover/language/language'),
  'lib/discover/language/languageCopy': () =>
    import('@/lib/discover/language/languageCopy'),
  'lib/discover/languageName': () => import('@/lib/discover/languageName'),
  'lib/discover/network/bestOf': () => import('@/lib/discover/network/bestOf'),
  'lib/discover/network/kicker': () => import('@/lib/discover/network/kicker'),
  'lib/discover/network/look': () => import('@/lib/discover/network/look'),
  'lib/discover/network/originals': () =>
    import('@/lib/discover/network/originals'),
  'lib/discover/network/sinceLine': () =>
    import('@/lib/discover/network/sinceLine'),
  'lib/discover/theme/themeCopy': () =>
    import('@/lib/discover/theme/themeCopy'),
  'lib/extension/extensionCard': () => import('@/lib/extension/extensionCard'),
  'lib/extension/extensionWords': () =>
    import('@/lib/extension/extensionWords'),
  'lib/home/archiveLine': () => import('@/lib/home/archiveLine'),
  'lib/home/bingeChoices': () => import('@/lib/home/bingeChoices'),
  'lib/home/bingeCopy': () => import('@/lib/home/bingeCopy'),
  'lib/home/bingePlan': () => import('@/lib/home/bingePlan'),
  'lib/home/bingeWall/compose': () => import('@/lib/home/bingeWall/compose'),
  'lib/home/bingeWall/layout': () => import('@/lib/home/bingeWall/layout'),
  'lib/home/bingeWall/nights': () => import('@/lib/home/bingeWall/nights'),
  'lib/home/bingeWall/words': () => import('@/lib/home/bingeWall/words'),
  'lib/home/connectedByCopy': () => import('@/lib/home/connectedByCopy'),
  'lib/home/connectionOrder': () => import('@/lib/home/connectionOrder'),
  'lib/home/didYouKnowFacts': () => import('@/lib/home/didYouKnowFacts'),
  'lib/home/genres': () => import('@/lib/home/genres'),
  'lib/home/homeCopy': () => import('@/lib/home/homeCopy'),
  'lib/home/ifYouLikedCopy': () => import('@/lib/home/ifYouLikedCopy'),
  'lib/home/laneCount': () => import('@/lib/home/laneCount'),
  'lib/home/personalFormat': () => import('@/lib/home/personalFormat'),
  'lib/home/pickWhy': () => import('@/lib/home/pickWhy'),
  'lib/home/premiereFormat': () => import('@/lib/home/premiereFormat'),
  'lib/home/releaseLine': () => import('@/lib/home/releaseLine'),
  'lib/home/showFacts': () => import('@/lib/home/showFacts'),
  'lib/home/slide': () => import('@/lib/home/slide'),
  'lib/home/spotlightLineText': () => import('@/lib/home/spotlightLineText'),
  'lib/home/stillsCopy': () => import('@/lib/home/stillsCopy'),
  'lib/home/syncNote': () => import('@/lib/home/syncNote'),
  'lib/home/syncStrip': () => import('@/lib/home/syncStrip'),
  'lib/home/thisWeek': () => import('@/lib/home/thisWeek'),
  'lib/home/versusCopy': () => import('@/lib/home/versusCopy'),
  'lib/home/versusRows': () => import('@/lib/home/versusRows'),
  'lib/home/viewerPaths': () => import('@/lib/home/viewerPaths'),
  'lib/home/whatsOn': () => import('@/lib/home/whatsOn'),
  'lib/home/whereSetCopy': () => import('@/lib/home/whereSetCopy'),
  'lib/import/problems': () => import('@/lib/import/problems'),
  'lib/import/problemWords': () => import('@/lib/import/problemWords'),
  'lib/library/shelfCopy': () => import('@/lib/library/shelfCopy'),
  'lib/marking/controlState': () => import('@/lib/marking/controlState'),
  'lib/marking/copy': () => import('@/lib/marking/copy'),
  'lib/marking/faceWords': () => import('@/lib/marking/faceWords'),
  'lib/marking/firstTracking': () => import('@/lib/marking/firstTracking'),
  'lib/marking/history/chips': () => import('@/lib/marking/history/chips'),
  'lib/marking/history/status': () => import('@/lib/marking/history/status'),
  'lib/marking/prefsPatch': () => import('@/lib/marking/prefsPatch'),
  'lib/marking/recordStubText': () => import('@/lib/marking/recordStubText'),
  'lib/marking/restore': () => import('@/lib/marking/restore'),
  'lib/marking/state': () => import('@/lib/marking/state'),
  'lib/marking/stop': () => import('@/lib/marking/stop'),
  'lib/marking/upNext': () => import('@/lib/marking/upNext'),
  'lib/marking/upTo': () => import('@/lib/marking/upTo'),
  'lib/marking/wait': () => import('@/lib/marking/wait'),
  'lib/marking/when': () => import('@/lib/marking/when'),
  'lib/passkeys/passkeyCopy': () => import('@/lib/passkeys/passkeyCopy'),
  'lib/profile/almostDoneCopy': () => import('@/lib/profile/almostDoneCopy'),
  'lib/profile/borrowable': () => import('@/lib/profile/borrowable'),
  'lib/profile/borrowedPicks': () => import('@/lib/profile/borrowedPicks'),
  'lib/profile/bothCopy': () => import('@/lib/profile/bothCopy'),
  'lib/profile/calendarDates': () => import('@/lib/profile/calendarDates'),
  'lib/profile/calendarModel': () => import('@/lib/profile/calendarModel'),
  'lib/profile/cameFrom': () => import('@/lib/profile/cameFrom'),
  'lib/profile/cardOfSeries': () => import('@/lib/profile/cardOfSeries'),
  'lib/profile/circleCopy': () => import('@/lib/profile/circleCopy'),
  'lib/profile/circleGroups': () => import('@/lib/profile/circleGroups'),
  'lib/profile/dayZero': () => import('@/lib/profile/dayZero'),
  'lib/profile/diary': () => import('@/lib/profile/diary'),
  'lib/profile/favouriteFacts': () => import('@/lib/profile/favouriteFacts'),
  'lib/profile/filterZero': () => import('@/lib/profile/filterZero'),
  'lib/profile/heroCopy': () => import('@/lib/profile/heroCopy'),
  'lib/profile/later': () => import('@/lib/profile/later'),
  'lib/profile/ledgerLines': () => import('@/lib/profile/ledgerLines'),
  'lib/profile/matchCopy': () => import('@/lib/profile/matchCopy'),
  'lib/profile/memberSince': () => import('@/lib/profile/memberSince'),
  'lib/profile/relation': () => import('@/lib/profile/relation'),
  'lib/profile/runway': () => import('@/lib/profile/runway'),
  'lib/profile/shelfQuery': () => import('@/lib/profile/shelfQuery'),
  'lib/profile/splitCopy': () => import('@/lib/profile/splitCopy'),
  'lib/profile/stackWatched': () => import('@/lib/profile/stackWatched'),
  'lib/profile/startCards': () => import('@/lib/profile/startCards'),
  'lib/profile/startDeck': () => import('@/lib/profile/startDeck'),
  'lib/profile/tickets': () => import('@/lib/profile/tickets'),
  'lib/profile/tileView': () => import('@/lib/profile/tileView'),
  'lib/profile/unseenShows': () => import('@/lib/profile/unseenShows'),
  'lib/search/sections': () => import('@/lib/search/sections'),
  'lib/series/bingeCopy': () => import('@/lib/series/bingeCopy'),
  'lib/series/episodes/episodeSteps': () =>
    import('@/lib/series/episodes/episodeSteps'),
  'lib/series/episodes/facts': () => import('@/lib/series/episodes/facts'),
  'lib/series/episodes/format': () => import('@/lib/series/episodes/format'),
  'lib/series/episodes/marks': () => import('@/lib/series/episodes/marks'),
  'lib/series/episodes/panelRows': () =>
    import('@/lib/series/episodes/panelRows'),
  'lib/series/episodes/wall': () => import('@/lib/series/episodes/wall'),
  'lib/series/infoFacts': () => import('@/lib/series/infoFacts'),
  'lib/series/progress/progressLine': () =>
    import('@/lib/series/progress/progressLine'),
  'lib/series/progress/progressMap': () =>
    import('@/lib/series/progress/progressMap'),
  'lib/series/showSummary': () => import('@/lib/series/showSummary'),
  'lib/signIn/nextScene': () => import('@/lib/signIn/nextScene'),
  'lib/signIn/signInNeeded': () => import('@/lib/signIn/signInNeeded'),
  'lib/stats/everydayModel': () => import('@/lib/stats/everydayModel'),
  'lib/stats/finishedModel': () => import('@/lib/stats/finishedModel'),
  'lib/stats/firstlastModel': () => import('@/lib/stats/firstlastModel'),
  'lib/stats/format': () => import('@/lib/stats/format'),
  'lib/stats/headerModel': () => import('@/lib/stats/headerModel'),
  'lib/stats/mapModel': () => import('@/lib/stats/mapModel'),
  'lib/stats/nightModel': () => import('@/lib/stats/nightModel'),
  'lib/stats/popularModel': () => import('@/lib/stats/popularModel'),
  'lib/stats/sentence': () => import('@/lib/stats/sentence'),
  'lib/stats/servicesModel': () => import('@/lib/stats/servicesModel'),
  'lib/stats/showsModel': () => import('@/lib/stats/showsModel'),
  'lib/stats/statsYear': () => import('@/lib/stats/statsYear'),
  'lib/stats/watchTime': () => import('@/lib/stats/watchTime'),
  'lib/stats/whenModel': () => import('@/lib/stats/whenModel'),
  'lib/stats/worldDots': () => import('@/lib/stats/worldDots'),
  'lib/viewer/profileRole': () => import('@/lib/viewer/profileRole'),
  'lib/viewer/setupHintKey': () => import('@/lib/viewer/setupHintKey'),
  'lib/watchProviders/appService': () =>
    import('@/lib/watchProviders/appService'),
  'lib/watchProviders/dropped': () => import('@/lib/watchProviders/dropped'),
  'lib/watchProviders/pickWhere': () =>
    import('@/lib/watchProviders/pickWhere'),
  'lib/watchProviders/region': () => import('@/lib/watchProviders/region'),
  'lib/welcome/answer': () => import('@/lib/welcome/answer'),
  'lib/welcome/answers': () => import('@/lib/welcome/answers'),
  'lib/welcome/card': () => import('@/lib/welcome/card'),
  'lib/welcome/copy': () => import('@/lib/welcome/copy'),
  'lib/welcome/flow': () => import('@/lib/welcome/flow'),
  'lib/welcome/historyFoot': () => import('@/lib/welcome/historyFoot'),
  'lib/welcome/link': () => import('@/lib/welcome/link'),
  'lib/welcome/merge': () => import('@/lib/welcome/merge'),
  'lib/welcome/rank': () => import('@/lib/welcome/rank'),
  'lib/welcome/setup': () => import('@/lib/welcome/setup'),
  'lib/welcome/standing': () => import('@/lib/welcome/standing'),
  'lib/welcome/state': () => import('@/lib/welcome/state'),
  'lib/welcome/suggestionsQuery': () =>
    import('@/lib/welcome/suggestionsQuery'),
  'lib/welcome/unconnectable': () => import('@/lib/welcome/unconnectable'),
  'lib/welcome/words': () => import('@/lib/welcome/words'),
} as const;

const SRC = path.resolve(import.meta.dirname, '..');

const CLIENT_PACKAGE =
  /^(?:react|react-dom|next|zustand|motion|client-only)(?:\/|$)/;

/** Runtime imports and re-exports: `import type` / `export type` are left out */
const VALUE_SPECIFIER =
  /\b(?:import|export)\s+(?!type\s)(?:[^'";]*?\bfrom\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g;

const USE_CLIENT =
  /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*['"]use client['"]/;

/** A comment in an import's braces could otherwise end the match early */
const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

function resolveFile(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/')
    ? path.join(SRC, specifier.slice(2))
    : specifier.startsWith('.')
      ? path.join(path.dirname(from), specifier)
      : null;
  if (!base) {
    return null;
  }
  const candidates = ['.ts', '.tsx', '/index.ts', '/index.tsx', ''].map(
    (ext) => `${base}${ext}`,
  );
  return (
    candidates.find((file) => /\.\w+$/.test(file) && existsSync(file)) ?? base
  );
}

/** What in a module's runtime import graph a server can't load */
function clientReasons(entry: string): ReadonlyArray<string> {
  const reasons: string[] = [];
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) {
      return;
    }
    seen.add(file);
    const name = path.relative(SRC, file);
    if (!/\.ts$/.test(file)) {
      reasons.push(`${name}: not a plain .ts module`);
      return;
    }
    const text = readFileSync(file, 'utf8');
    if (USE_CLIENT.test(text)) {
      reasons.push(`${name}: 'use client'`);
    }
    for (const [, from, dynamic] of withoutComments(text).matchAll(
      VALUE_SPECIFIER,
    )) {
      const specifier = from ?? dynamic ?? '';
      if (CLIENT_PACKAGE.test(specifier)) {
        reasons.push(`${name}: imports ${specifier}`);
        continue;
      }
      const target = resolveFile(file, specifier);
      if (target) {
        visit(target);
      }
    }
  };
  visit(`${path.join(SRC, entry)}.ts`);
  return reasons;
}

describe('clientReasons', () => {
  // bulk.ts imports ./chain (which imports lib/actions/settled: next/navigation)
  // and ./store (zustand) as a type only
  const reasons = clientReasons('lib/marking/bulk');

  it('finds a client import behind a relative import', () => {
    expect(reasons).toContain(
      'lib/actions/settled.ts: imports next/navigation',
    );
  });

  it("finds a 'use client' module", () => {
    expect(clientReasons('lib/marking/promptSignIn')).toContain(
      "lib/marking/promptSignIn.ts: 'use client'",
    );
  });

  it('skips type-only imports', () => {
    expect(reasons.join('\n')).not.toContain('zustand');
  });
});

describe.each(Object.entries(MODULES))('%s', (entry, load) => {
  it('imports nothing client-only', () => {
    expect(clientReasons(entry)).toEqual([]);
  });

  it('loads without a browser', async () => {
    expect(typeof window).toBe('undefined');
    await expect(load()).resolves.toBeTypeOf('object');
  });
});
