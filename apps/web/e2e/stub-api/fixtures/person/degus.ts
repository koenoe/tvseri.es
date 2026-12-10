import {
  buildCareer,
  buildShows,
  buildWatched,
  type Credit,
  type StubPerson,
} from './build.ts';

/**
 * James Degus (TMDB 1721838), the sparse person: no photo, no biography,
 * no family or awards, an IMDb id and crew credits only (Breaking Bad and
 * Better Call Saul), so his Career key is "Thicker" alone and his Series
 * has no role or episodes, only the crew work. Nobody has watched his work.
 */

const credits: ReadonlyArray<Credit> = [
  {
    crew: [{ episodeCount: 31, job: 'Stand In' }],
    episodes: 31,
    id: 1396,
    name: 'Breaking Bad',
    year: 2008,
  },
  {
    crew: [{ episodeCount: 9, job: 'Stand In' }],
    episodes: 9,
    id: 60059,
    name: 'Better Call Saul',
    year: 2015,
  },
];

const shows = buildShows(credits);

export const degus: StubPerson = {
  career: buildCareer(shows, [
    { endYear: 2013, id: 1396 },
    { endYear: 2017, id: 60059, years: [2015, 2017] },
  ]),
  collaborators: { collaborators: [] },
  familyAndAwards: { awards: null, family: null },
  knownFor: [],
  links: {
    links: [
      {
        id: 'nm2391834',
        type: 'imdb',
        url: 'https://www.imdb.com/name/nm2391834/',
      },
    ],
  },
  person: {
    character: '',
    gender: 'male',
    id: 1721838,
    image: '',
    imdbId: 'nm2391834',
    isAdult: false,
    job: '',
    knownForDepartment: 'Crew',
    name: 'James Degus',
    numberOfEpisodes: 0,
    slug: 'james-degus',
  },
  shows,
  watched: buildWatched(shows, []),
};
