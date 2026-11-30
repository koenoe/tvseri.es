import { describe, expect, it } from 'vitest';

import { bbcRow } from './bbcRow';
import { disneyRow } from './disneyRow';
import { hboRow } from './hboRow';
import { compareTitles, MATCHER_VERSION, titleKey } from './matcher';
import { netflixRow } from './netflixRow';
import {
  parseEpisodeNumber,
  recogniseSeasonNumber,
  splitEntry,
} from './parseEntry';
import { primeRow, primeSeason } from './primeRow';

/**
 * The matching rules this version stands for. A change that fails this
 * table changes how rows are matched: update the table AND bump
 * MATCHER_VERSION (and RULES_VERSION here) in the same commit, so syncs
 * re-check their open review entries.
 */
const RULES_VERSION = 4;

describe('MATCHER_VERSION pins the matching rules (import-39)', () => {
  it('is the version this table was written for', () => {
    expect(MATCHER_VERSION).toBe(RULES_VERSION);
  });

  it('splits combined entries', () => {
    expect(
      [
        'Stranger Things: Stranger Things 4: Chapter One: The Hellfire Club',
        'Black Mirror: Specials: White Christmas',
        'Fit for TV: The Reality of the Biggest...',
        'Dark: Season 2...',
        'Dark: Seas...',
        'Wednesday: Episode 3',
      ].map(splitEntry),
    ).toEqual([
      {
        episode: 'Chapter One: The Hellfire Club',
        season: 'Stranger Things 4',
        title: 'Stranger Things',
      },
      { episode: 'White Christmas', season: 'Specials', title: 'Black Mirror' },
      {
        episode: 'The Reality of the Biggest...',
        season: '',
        title: 'Fit for TV',
      },
      { episode: '', season: '', title: 'Dark' },
      { episode: '', season: '', title: 'Dark' },
      { episode: 'Episode 3', season: '', title: 'Wednesday' },
    ]);
  });

  it('reads season and episode numbers', () => {
    expect(
      [
        'Season 0',
        'Specials',
        'Limited Series',
        'Third Season',
        'Book Two',
      ].map(recogniseSeasonNumber),
    ).toEqual([0, 0, 1, 3, null]);
    expect(
      ['Chapter Two', 'Episode 12', '0', 'Second Episode', 'Pilot'].map(
        parseEpisodeNumber,
      ),
    ).toEqual([2, 12, null, 2, null]);
  });

  it('compares titles and keys them', () => {
    expect(
      [
        ['The Office (U.K.)', 'the office (uk)'],
        ['東京2', 'ソウル2'],
        ['ロマンス', 'ロマンス '],
        ['The Reunion', 'The Reunion Part 1'],
        // Either side of the similarity threshold (0.75): 0.778 and 0.714
        ['Mirrorball', 'Mirrorbell'],
        ['Falconer', 'Falconry'],
      ].map(([a, b]) => compareTitles(a!, b!)),
    ).toEqual(['exact', 'none', 'exact', 'similar', 'similar', 'none']);
    expect(['Dark (TV) (TV)', '東京2', 'ロマンス#'].map(titleKey)).toEqual([
      'dark',
      '東京2',
      'ロマンス',
    ]);
  });

  it('reads the services’ rows', () => {
    expect(primeSeason('THE BOYS (TV) - SEASON 05 - Part 2 (4K UHD)')).toEqual({
      part: 2,
      season: 5,
      show: 'THE BOYS',
    });
    expect(
      [
        primeRow({ season: 5, show: 'The Boys' }, 'Episode 3: Name', 0, 0),
        primeRow({ part: 2, season: 5, show: 'The Boys' }, 'Episode 3', 0, 0),
        primeRow(
          { part: 2, season: 5, show: 'The Boys' },
          'Episode 3: Chapter Two',
          0,
          0,
        ),
        primeRow(
          { part: 2, season: 5, show: 'The Boys' },
          'Episode 3: Hm',
          0,
          0,
        ),
      ].map((row) => row?.episode),
    ).toEqual([3, 'Part 2 · 3', 'Part 2 · 3', 'Hm']);
    expect(
      netflixRow(
        {
          date: 0,
          movieID: 1,
          seriesTitle: ' ',
          title: 'Dark: Season 1: Secrets',
        },
        0,
      ),
    ).toMatchObject({
      row: { episode: 'Secrets', season: 'Season 1', title: 'Dark' },
    });
    expect(
      bbcRow(
        {
          durationSeconds: null,
          parentPosition: null,
          subtitle: 'Series 3: Episode 3',
          title: 'Taskmaster',
        },
        0,
        0,
      ),
    ).toMatchObject({ episode: 3, season: 'Series 3' });
    expect(
      [
        hboRow(
          {
            episodeNumber: 2,
            name: 'Shit Show',
            seasonNumber: 1,
            showName: 'Succession',
            videoType: 'EPISODE',
          },
          0,
          0,
        ),
        hboRow(
          {
            episodeNumber: null,
            name: 'Special',
            seasonNumber: null,
            showName: 'Succession',
            videoType: 'EPISODE',
          },
          0,
          0,
        ),
      ].map((row) => [row?.season, row?.episode]),
    ).toEqual([
      [1, 2],
      ['', 'Special'],
    ]);
    expect(
      [
        disneyRow(
          { episode: 4, season: 2, series: 'The Bear', title: 'Honeydew' },
          0,
          0,
        ),
        disneyRow(
          { episode: null, season: null, series: 'The Bear', title: 'Extra' },
          0,
          0,
        ),
      ].map((row) => [row?.season, row?.episode]),
    ).toEqual([
      [2, 4],
      ['', 'Extra'],
    ]);
  });
});
