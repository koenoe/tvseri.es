#if DEMO
import Foundation

/// Offline demo JSON payloads for Profile views, previews, and tests.
/// All payloads match the strict `/api/app/u/*` and `/api/app/me/*` contracts.
nonisolated enum DemoProfileData {
    static let overviewOwner = #"""
    {
      "favourites": {
        "items": [
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
            "backdropColor": "#1c2223",
            "facts": ["2 seasons", "Returning", "15h 50m"],
            "inFavourites": true,
            "logo": "",
            "logoRatio": null,
            "relation": null,
            "seriesId": 95396,
            "slug": "severance",
            "title": "Severance"
          },
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sGbaYFECaPLnwSsYijbek9UsTGY.jpg",
            "backdropColor": "#282818",
            "facts": ["3 seasons", "Returning", "16h 10m"],
            "inFavourites": true,
            "logo": "",
            "logoRatio": null,
            "relation": null,
            "seriesId": 136315,
            "slug": "the-bear",
            "title": "The Bear"
          },
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
            "backdropColor": "#182428",
            "facts": ["3 seasons", "Ended", "23h 40m"],
            "inFavourites": true,
            "logo": "",
            "logoRatio": null,
            "relation": null,
            "seriesId": 70523,
            "slug": "dark",
            "title": "Dark"
          }
        ],
        "suggestions": [],
        "totalCount": 12
      },
      "identity": {
        "createdAt": "2024-03-14T10:00:00.000Z",
        "episodesCount": 412,
        "finishedCount": 19,
        "followersCount": 6,
        "following": null,
        "followingCount": 8,
        "followsYou": false,
        "id": "01STUBALEX0000000000000000",
        "isDayZero": false,
        "isOwner": true,
        "username": "alex",
        "watchesOn": [
          { "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" },
          { "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg", "name": "Apple TV" }
        ],
        "watchesOnExtra": 1
      },
      "owner": {
        "almostDone": {
          "closestText": "One finale left on The Bear",
          "items": [
            {
              "backdropColor": "#282818",
              "code": "S03E10",
              "episode": 10,
              "firstEpisodeNumber": 10,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
              "season": 3,
              "seasonDone": 9,
              "seasonTotal": 10,
              "seriesId": 136315,
              "slug": "the-bear",
              "timeLeftShort": "38m",
              "timeLeftText": "38m left",
              "title": "The Bear",
              "toGo": 1
            }
          ]
        },
        "catchingUp": {
          "items": [
            {
              "backdropColor": "#180818",
              "chips": [
                { "code": "S02E05", "episode": 5, "label": "E5", "runtime": 46 },
                { "code": "S02E06", "episode": 6, "label": "E6", "runtime": 48 }
              ],
              "nextCode": "S02E05",
              "nextSeasonChip": null,
              "nextTitle": "Trojan’s Horse",
              "overflowCount": 2,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
              "runtimeText": "3h 10m",
              "runway": {
                "date": "Thu",
                "daysToGo": 3,
                "kind": "out-now",
                "label": "Out now"
              },
              "season": 2,
              "seriesId": 95396,
              "slug": "severance",
              "title": "Severance",
              "waitingCount": 4
            }
          ]
        },
        "circle": {
          "followingCount": 8,
          "picks": [
            {
              "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sGbaYFECaPLnwSsYijbek9UsTGY.jpg",
              "backdropColor": "#1c2223",
              "logo": "",
              "logoRatio": null,
              "people": [
                { "level": "super", "sharedCount": 24, "username": "mara" }
              ],
              "reason": "@mara favourited this",
              "seasonsEpisodes": "2 seasons · 18 episodes",
              "seriesId": 250308,
              "slug": "the-pitt",
              "title": "The Pitt",
              "year": "2025"
            }
          ]
        },
        "comingUp": {
          "later": [
            {
              "backdropColor": "#282818",
              "date": "2027-02-01",
              "daysToGo": 55,
              "kind": "returning",
              "label": "In 8 weeks",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
              "progressFraction": 0.65,
              "seriesId": 79744,
              "slug": "the-rookie",
              "title": "The Rookie"
            }
          ],
          "nothingAhead": false,
          "tickets": [
            {
              "airDate": "2026-12-10",
              "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
              "code": "S04E02",
              "color": "#603b20",
              "episode": 2,
              "facts": ["Thu Dec 10"],
              "isFinale": false,
              "kind": "episode",
              "label": "Episode 2",
              "logo": "",
              "logoRatio": null,
              "meta": [],
              "note": "Weekly",
              "onWatchlist": false,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/6M74FnsJEB2cl6w5tUMKgxvmUSm.jpg",
              "provider": null,
              "season": 4,
              "seriesId": 130853,
              "title": "Bad Monkey",
              "waiting": false
            }
          ]
        },
        "getStarted": null,
        "outNow": {
          "items": [
            {
              "airDate": "2026-12-08",
              "backdropColor": "#1c2223",
              "cancelled": false,
              "code": "S04E01",
              "episode": 1,
              "footnote": "Series finale",
              "kind": "episode",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
              "runtimeText": "52m",
              "season": 4,
              "seriesId": 303630,
              "slug": "cupertino",
              "subtitle": "New today",
              "title": "Cupertino"
            }
          ],
          "nextComingUpText": "Next up on Thursday"
        },
        "paused": {
          "items": [
            {
              "backdropColor": "#084868",
              "code": "S01E05",
              "lastWatchedAt": 1791000000000,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/jgfHT7oLJtBDlRABiTTEp2AEret.jpg",
              "seriesId": 273247,
              "slug": "the-lowdown",
              "title": "The Lowdown"
            }
          ]
        },
        "pickOne": {
          "badge": "From your watchlist",
          "cards": [
            {
              "backdropColor": "#1c2223",
              "metaLine": "3 seasons · Ended",
              "networkLogo": null,
              "networkName": null,
              "onWatchlist": true,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
              "seriesId": 70523,
              "slug": "dark",
              "title": "Dark"
            },
            {
              "backdropColor": "#282818",
              "metaLine": "1 season · Ended",
              "networkLogo": null,
              "networkName": null,
              "onWatchlist": true,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
              "seriesId": 87108,
              "slug": "chernobyl",
              "title": "Chernobyl"
            },
            {
              "backdropColor": "#180818",
              "metaLine": "2 seasons · Returning",
              "networkLogo": null,
              "networkName": "Apple TV",
              "onWatchlist": true,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
              "seriesId": 95396,
              "slug": "severance",
              "title": "Severance"
            },
            {
              "backdropColor": "#282818",
              "metaLine": "3 seasons · Returning",
              "networkLogo": null,
              "networkName": null,
              "onWatchlist": true,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
              "seriesId": 136315,
              "slug": "the-bear",
              "title": "The Bear"
            },
            {
              "backdropColor": "#084868",
              "metaLine": "7 seasons · Returning",
              "networkLogo": null,
              "networkName": null,
              "onWatchlist": true,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
              "seriesId": 79744,
              "slug": "the-rookie",
              "title": "The Rookie"
            }
          ],
          "source": "watchlist",
          "watchlistCount": 14
        },
        "seasonLedger": {
          "active": {
            "holes": [
              {
                "airDate": "2024-06-27",
                "airDateText": "Aired Jun 2024",
                "code": "S03E04",
                "episode": 4,
                "season": 3,
                "title": "Violet"
              }
            ],
            "openCount": 1,
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
            "seasonCount": 3,
            "seasons": [
              { "episodeCount": 8, "runs": [{ "from": 1, "kind": "watched", "to": 8 }], "season": 1 },
              { "episodeCount": 10, "runs": [{ "from": 1, "kind": "watched", "to": 10 }], "season": 2 },
              {
                "episodeCount": 10,
                "runs": [
                  { "from": 1, "kind": "watched", "to": 3 },
                  { "from": 4, "kind": "gap", "to": 4 },
                  { "from": 5, "kind": "watched", "to": 10 }
                ],
                "season": 3
              }
            ],
            "seriesId": 136315,
            "slug": "the-bear",
            "title": "The Bear"
          },
          "shows": [
            {
              "openCount": 1,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
              "seriesId": 136315,
              "slug": "the-bear",
              "title": "The Bear"
            }
          ]
        },
        "upNext": {
          "borrowedPicks": [],
          "items": [
            {
              "facts": [{"highlight":false,"icon":"clock","kind":"runtime","text":"32m","wideOnly":false},{"highlight":true,"icon":"onAir","kind":"latest","text":"Latest episode","wideOnly":true}],
              "airDate": "2024-06-27",
              "airedCount": 10,
              "airedPercent": 100,
              "allOutOn": null,
              "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
              "backdropColor": "#282818",
              "code": "S03E05",
              "dripFact": null,
              "episode": 5,
              "episodeTitle": "Children",
              "hasMoreAiredSeasons": false,
              "isLatest": true,
              "lastWatchedAt": 1794400000000,
              "lastWatchedCode": "S03E04",
              "logo": "",
              "logoRatio": null,
              "nextAirDate": "",
              "nextSeasonTba": false,
              "nextToAir": null,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
              "runtime": 32,
              "season": 3,
              "seasonDone": 4,
              "seasonFinale": false,
              "seriesId": 136315,
              "slug": "the-bear",
              "still": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
              "timeLeftMinutes": 180,
              "title": "The Bear",
              "totalCount": 10,
              "toWatch": 6,
              "watchedCount": 4
            }
          ]
        }
      },
      "recentlyWatched": [
        {
          "backdropColor": "#282818",
          "codeRange": "S03E02–04",
          "episodes": [
            { "code": "S03E04", "episode": 4, "runtime": 35, "season": 3, "watchedAt": 1794400000000 },
            { "code": "S03E03", "episode": 3, "runtime": 34, "season": 3, "watchedAt": 1794390000000 },
            { "code": "S03E02", "episode": 2, "runtime": 31, "season": 3, "watchedAt": 1794380000000 }
          ],
          "isNewToYou": false,
          "latestWatchedAt": 1794400000000,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
          "seriesId": 136315,
          "slug": "the-bear",
          "title": "The Bear"
        },
        {
          "backdropColor": "#180818",
          "codeRange": "S02E04",
          "episodes": [
            { "code": "S02E04", "episode": 4, "runtime": 51, "season": 2, "watchedAt": 1794300000000 }
          ],
          "isNewToYou": false,
          "latestWatchedAt": 1794300000000,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
          "seriesId": 95396,
          "slug": "severance",
          "title": "Severance"
        },
        {
          "backdropColor": "#1c2223",
          "codeRange": "S01E05",
          "episodes": [
            { "code": "S01E05", "episode": 5, "runtime": 62, "season": 1, "watchedAt": 1794200000000 }
          ],
          "isNewToYou": false,
          "latestWatchedAt": 1794200000000,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
          "seriesId": 87108,
          "slug": "chernobyl",
          "title": "Chernobyl"
        }
      ],
      "visitor": null,
      "yearSoFar": {
        "currentWeekIndex": 48,
        "hasEpisodes": true,
        "sentence": "410 episodes, 14d 8h of TV. Mostly Drama and Crime, mostly on Netflix.",
        "weeks": [2, 4, 1, 0, 3, 5, 2, 4, 3, 1, 2, 6, 4, 2, 3, 1],
        "year": 2026
      }
    }
    """#

    static let overviewDayZero = #"""
    {
      "favourites": { "items": [], "suggestions": [], "totalCount": 0 },
      "identity": {
        "createdAt": "2026-12-08T10:00:00.000Z",
        "episodesCount": 0,
        "finishedCount": 0,
        "followersCount": 0,
        "following": null,
        "followingCount": 0,
        "followsYou": false,
        "id": "01STUBNINA0000000000000000",
        "isDayZero": true,
        "isOwner": true,
        "username": "nina",
        "watchesOn": [],
        "watchesOnExtra": 0
      },
      "owner": {
        "almostDone": { "closestText": null, "items": [] },
        "catchingUp": { "items": [] },
        "circle": { "followingCount": 0, "picks": [] },
        "comingUp": { "later": [], "nothingAhead": true, "tickets": [] },
        "getStarted": {
          "doneCount": 0,
          "regionServices": [
            { "id": 8, "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix", "selected": false },
            { "id": 350, "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg", "name": "Apple TV", "selected": true }
          ],
          "seenSuggestions": [
            {
              "backdropColor": "#1c2223",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
              "seriesId": 95396,
              "slug": "severance",
              "title": "Severance"
            },
            {
              "backdropColor": "#282818",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
              "seriesId": 136315,
              "slug": "the-bear",
              "title": "The Bear"
            },
            {
              "backdropColor": "#1c2223",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
              "seriesId": 70523,
              "slug": "dark",
              "title": "Dark"
            },
            {
              "backdropColor": "#282818",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
              "seriesId": 87108,
              "slug": "chernobyl",
              "title": "Chernobyl"
            },
            {
              "backdropColor": "#084868",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
              "seriesId": 79744,
              "slug": "the-rookie",
              "title": "The Rookie"
            },
            {
              "backdropColor": "#603b20",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/6M74FnsJEB2cl6w5tUMKgxvmUSm.jpg",
              "seriesId": 130853,
              "slug": "bad-monkey",
              "title": "Bad Monkey"
            },
            {
              "backdropColor": "#1c2223",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
              "seriesId": 303630,
              "slug": "cupertino",
              "title": "Cupertino"
            },
            {
              "backdropColor": "#084868",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/jgfHT7oLJtBDlRABiTTEp2AEret.jpg",
              "seriesId": 273247,
              "slug": "the-lowdown",
              "title": "The Lowdown"
            }
          ],
          "steps": [
            {
              "body": "Netflix, Prime Video, Apple TV… so home shows what you can actually watch.",
              "done": false,
              "kind": "services",
              "title": "Your services"
            },
            {
              "body": "Mark a few; they get the Watched label and shape the rows below.",
              "done": false,
              "kind": "alreadySeen",
              "title": "Series you’ve seen"
            },
            {
              "body": "Connect Netflix, Prime Video, Disney+, HBO Max, Paramount+, Apple TV+, iPlayer or Plex.",
              "done": false,
              "kind": "history",
              "title": "Your history"
            }
          ]
        },
        "outNow": { "items": [], "nextComingUpText": null },
        "paused": { "items": [] },
        "pickOne": {
          "badge": "Popular this week",
          "cards": [
            {
              "backdropColor": "#252728",
              "metaLine": "2 seasons · Returning",
              "networkLogo": null,
              "networkName": null,
              "onWatchlist": false,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
              "seriesId": 95396,
              "slug": "severance",
              "title": "Severance"
            }
          ],
          "source": "trending",
          "watchlistCount": 0
        },
        "seasonLedger": { "active": null, "shows": [] },
        "upNext": { "borrowedPicks": [], "items": [] }
      },
      "recentlyWatched": [],
      "visitor": null,
      "yearSoFar": {
        "currentWeekIndex": null,
        "hasEpisodes": false,
        "sentence": null,
        "weeks": [],
        "year": 2026
      }
    }
    """#

    static let overviewVisitor = #"""
    {
      "favourites": {
        "items": [
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
            "backdropColor": "#1c2223",
            "facts": ["2 seasons", "Returning", "15h 50m"],
            "inFavourites": true,
            "logo": "",
            "logoRatio": null,
            "relation": { "kind": "both-love", "label": "You both like this" },
            "seriesId": 95396,
            "slug": "severance",
            "title": "Severance"
          }
        ],
        "suggestions": [],
        "totalCount": 6
      },
      "identity": {
        "createdAt": "2025-02-01T12:00:00.000Z",
        "episodesCount": 284,
        "finishedCount": 14,
        "followersCount": 12,
        "following": false,
        "followingCount": 9,
        "followsYou": true,
        "id": "01STUBMARA0000000000000000",
        "isDayZero": false,
        "isOwner": false,
        "username": "mara",
        "watchesOn": [
          { "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" }
        ],
        "watchesOnExtra": 0
      },
      "owner": null,
      "recentlyWatched": [
        {
          "backdropColor": "#1c2223",
          "codeRange": "S02E03",
          "episodes": [
            { "code": "S02E03", "episode": 3, "runtime": 51, "season": 2, "watchedAt": 1794300000000 }
          ],
          "isNewToYou": true,
          "latestWatchedAt": 1794300000000,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
          "seriesId": 136315,
          "slug": "the-bear",
          "title": "The Bear"
        }
      ],
      "visitor": {
        "alsoWatching": {
          "items": [
            {
              "backdropColor": "#282818",
              "canAddWatchlist": true,
              "isNewToYou": true,
              "lastWatchedAt": 1794100000000,
              "lastWatchedCode": "S01E04",
              "onWatchlist": false,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
              "seriesId": 87108,
              "slug": "chernobyl",
              "title": "Chernobyl"
            }
          ]
        },
        "bothWatch": {
          "items": [
            {
              "backdropColor": "#1c2223",
              "factsLine": "You S03E04 · @mara S02E01",
              "nextLabel": "2 episodes ahead",
              "nextTone": "cyan",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
              "relationLine": "Both watching The Bear",
              "seriesId": 136315,
              "slug": "the-bear",
              "title": "The Bear"
            }
          ],
          "sharedCount": 4
        },
        "match": {
          "lead": "Very strong taste overlap",
          "level": "super",
          "levelWord": "Super match",
          "newToYou": [
            {
              "backdropColor": "#1c2223",
              "onWatchlist": false,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
              "seriesId": 70523,
              "slug": "dark",
              "title": "Dark"
            },
            {
              "backdropColor": "#282818",
              "onWatchlist": true,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
              "seriesId": 87108,
              "slug": "chernobyl",
              "title": "Chernobyl"
            },
            {
              "backdropColor": "#084868",
              "onWatchlist": false,
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
              "seriesId": 79744,
              "slug": "the-rookie",
              "title": "The Rookie"
            }
          ],
          "notEnough": false,
          "proofParts": [
            { "kind": "text", "seriesId": null, "text": "You both watch " },
            { "kind": "series", "seriesId": 95396, "text": "Severance" },
            { "kind": "text", "seriesId": null, "text": " and " },
            { "kind": "series", "seriesId": 136315, "text": "The Bear" },
            { "kind": "text", "seriesId": null, "text": "." }
          ],
          "sharedCount": 24
        },
        "tasteSplit": {
          "items": [
            {
              "genreName": "Drama",
              "genreSlug": "drama",
              "ownerLabel": "mara",
              "theirCount": 14,
              "theirFraction": 0.7,
              "yourCount": 18,
              "yourFraction": 0.9
            },
            {
              "genreName": "Sci-Fi & Fantasy",
              "genreSlug": "sci-fi-fantasy",
              "ownerLabel": "mara",
              "theirCount": 22,
              "theirFraction": 0.9,
              "yourCount": 9,
              "yourFraction": 0.38
            }
          ]
        },
        "watchingNow": {
          "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
          "backdropColor": "#1c2223",
          "code": "S02E04",
          "episodeTitle": "Woe’s Hollow",
          "facts": ["2 seasons", "Sci-Fi & Fantasy"],
          "isNewToYou": true,
          "logo": "",
          "logoRatio": null,
          "onWatchlist": false,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
          "seriesId": 95396,
          "slug": "severance",
          "title": "Severance"
        },
        "watchlist": {
          "count": 8,
          "posters": [
            {
              "backdropColor": "#1c2223",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
              "seriesId": 70523,
              "slug": "dark",
              "title": "Dark"
            },
            {
              "backdropColor": "#282818",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
              "seriesId": 87108,
              "slug": "chernobyl",
              "title": "Chernobyl"
            },
            {
              "backdropColor": "#084868",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
              "seriesId": 79744,
              "slug": "the-rookie",
              "title": "The Rookie"
            },
            {
              "backdropColor": "#603b20",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/6M74FnsJEB2cl6w5tUMKgxvmUSm.jpg",
              "seriesId": 130853,
              "slug": "bad-monkey",
              "title": "Bad Monkey"
            },
            {
              "backdropColor": "#1c2223",
              "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
              "seriesId": 303630,
              "slug": "cupertino",
              "title": "Cupertino"
            }
          ]
        }
      },
      "yearSoFar": {
        "currentWeekIndex": 48,
        "hasEpisodes": true,
        "sentence": "64 episodes, 2d 3h of TV. Mostly Comedy and Drama, mostly on Apple TV.",
        "weeks": [1, 2, 0, 4, 3, 2],
        "year": 2026
      }
    }
    """#

    static let libraryOwner = #"""
    {
      "before": 0,
      "bulkAction": { "kind": "stop", "label": "Stopped watching", "shortLabel": "Stopped" },
      "counts": {
        "all": 24,
        "favourites": 8,
        "finished": 9,
        "stopped": 2,
        "upToDate": 5,
        "watching": 8,
        "watchlist": 11
      },
      "defaultShelf": "watching",
      "description": "Every series you’re in the middle of, last watched first.",
      "earlierLabel": null,
      "empty": null,
      "episodesCount": 412,
      "filter": null,
      "finishedCount": 19,
      "fromLetter": null,
      "isOwner": true,
      "items": [
        {
          "addedAt": 1794400000000,
          "airing": false,
          "code": "S03E05",
          "hasAired": true,
          "heart": true,
          "historySeason": 3,
          "id": 136315,
          "initial": "b",
          "line": { "aired": 100, "watched": 40 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "6 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
          "slug": "the-bear",
          "snoozedUntil": null,
          "title": "The Bear",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1794200000000,
          "airing": true,
          "code": "S02E05",
          "hasAired": true,
          "heart": true,
          "historySeason": 2,
          "id": 95396,
          "initial": "s",
          "line": { "aired": 80, "watched": 45 },
          "meta": [{ "bare": false, "kind": "binge", "narrowText": "Binge · 4", "text": "Waiting to binge" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
          "slug": "severance",
          "snoozedUntil": null,
          "title": "Severance",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1794000000000,
          "airing": false,
          "code": "S01E03",
          "hasAired": true,
          "heart": false,
          "historySeason": 1,
          "id": 87108,
          "initial": "c",
          "line": { "aired": 100, "watched": 60 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "2 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
          "slug": "chernobyl",
          "snoozedUntil": null,
          "title": "Chernobyl",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1793800000000,
          "airing": false,
          "code": "S02E04",
          "hasAired": true,
          "heart": false,
          "historySeason": 2,
          "id": 70523,
          "initial": "d",
          "line": { "aired": 100, "watched": 50 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "4 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
          "slug": "dark",
          "snoozedUntil": null,
          "title": "Dark",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1793600000000,
          "airing": true,
          "code": "S04E02",
          "hasAired": true,
          "heart": false,
          "historySeason": 4,
          "id": 130853,
          "initial": "b",
          "line": { "aired": 40, "watched": 20 },
          "meta": [{ "bare": false, "kind": "nextEpisode", "narrowText": "Thu", "text": "Thu Dec 10" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/6M74FnsJEB2cl6w5tUMKgxvmUSm.jpg",
          "slug": "bad-monkey",
          "snoozedUntil": null,
          "title": "Bad Monkey",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1793400000000,
          "airing": false,
          "code": "S02E09",
          "hasAired": true,
          "heart": true,
          "historySeason": 2,
          "id": 250308,
          "initial": "c",
          "line": { "aired": 100, "watched": 75 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "3 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
          "slug": "cupertino",
          "snoozedUntil": null,
          "title": "Cupertino",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1793200000000,
          "airing": false,
          "code": "S01E05",
          "hasAired": true,
          "heart": false,
          "historySeason": 1,
          "id": 259496,
          "initial": "l",
          "line": { "aired": 100, "watched": 62 },
          "meta": [{ "bare": false, "kind": "snoozed", "narrowText": "Snoozed", "text": "Snoozed · 3m" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/jgfHT7oLJtBDlRABiTTEp2AEret.jpg",
          "slug": "the-lowdown",
          "snoozedUntil": 1798000000000,
          "title": "The Lowdown",
          "undated": false,
          "visitorRelation": null
        },
        {
          "addedAt": 1793000000000,
          "airing": true,
          "code": "S04E01",
          "hasAired": true,
          "heart": false,
          "historySeason": 4,
          "id": 79744,
          "initial": "r",
          "line": { "aired": 70, "watched": 50 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "5 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
          "slug": "the-rookie",
          "snoozedUntil": null,
          "title": "The Rookie",
          "undated": false,
          "visitorRelation": null
        }
      ],
      "letters": ["b", "c", "d", "l", "p", "r", "s"],
      "nextCursor": null,
      "prevCursor": null,
      "q": "",
      "shelf": "watching",
      "sort": "last",
      "sorts": [
        { "id": "last", "label": "Last watched" },
        { "id": "left", "label": "Most left" },
        { "id": "az", "label": "A–Z" }
      ],
      "title": "Watching",
      "total": 8,
      "username": "alex",
      "visitorFilters": null,
      "watchingFilters": { "all": 8, "snoozed": 1, "waiting": 1 },
      "withFilter": null
    }
    """#

    static let libraryVisitor = #"""
    {
      "before": 0,
      "bulkAction": null,
      "counts": {
        "all": 28,
        "favourites": 12,
        "finished": 14,
        "stopped": 1,
        "upToDate": 4,
        "watching": 5,
        "watchlist": 9
      },
      "defaultShelf": "watching",
      "description": "Every series @mara is in the middle of, last watched first.",
      "earlierLabel": null,
      "empty": null,
      "episodesCount": 284,
      "filter": null,
      "finishedCount": 14,
      "fromLetter": null,
      "isOwner": false,
      "items": [
        {
          "addedAt": 1794400000000,
          "airing": false,
          "code": "S02E04",
          "hasAired": true,
          "heart": true,
          "historySeason": 2,
          "id": 95396,
          "initial": "s",
          "line": { "aired": 100, "watched": 50 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "5 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
          "slug": "severance",
          "snoozedUntil": null,
          "title": "Severance",
          "undated": false,
          "visitorRelation": { "canAddWatchlist": true, "kind": "both-love", "label": "Both love this", "onWatchlist": false }
        },
        {
          "addedAt": 1794100000000,
          "airing": false,
          "code": "S01E04",
          "hasAired": true,
          "heart": false,
          "historySeason": 1,
          "id": 87108,
          "initial": "c",
          "line": { "aired": 100, "watched": 80 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "1 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
          "slug": "chernobyl",
          "snoozedUntil": null,
          "title": "Chernobyl",
          "undated": false,
          "visitorRelation": { "canAddWatchlist": true, "kind": "new", "label": "New to you", "onWatchlist": true }
        },
        {
          "addedAt": 1793900000000,
          "airing": false,
          "code": "S02E01",
          "hasAired": true,
          "heart": true,
          "historySeason": 2,
          "id": 136315,
          "initial": "b",
          "line": { "aired": 100, "watched": 35 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "9 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
          "slug": "the-bear",
          "snoozedUntil": null,
          "title": "The Bear",
          "undated": false,
          "visitorRelation": { "canAddWatchlist": false, "kind": "watching", "label": "You’re watching", "onWatchlist": false }
        },
        {
          "addedAt": 1793700000000,
          "airing": false,
          "code": "S01E08",
          "hasAired": true,
          "heart": false,
          "historySeason": 1,
          "id": 70523,
          "initial": "d",
          "line": { "aired": 100, "watched": 45 },
          "meta": [{ "bare": false, "kind": "plain", "narrowText": null, "text": "18 to go" }],
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
          "slug": "dark",
          "snoozedUntil": null,
          "title": "Dark",
          "undated": false,
          "visitorRelation": { "canAddWatchlist": true, "kind": "new", "label": "New to you", "onWatchlist": false }
        }
      ],
      "letters": ["b", "c", "d", "s"],
      "nextCursor": null,
      "prevCursor": null,
      "q": "",
      "shelf": "watching",
      "sort": "last",
      "sorts": [
        { "id": "last", "label": "Last watched" },
        { "id": "az", "label": "A–Z" }
      ],
      "title": "Watching",
      "total": 4,
      "username": "mara",
      "visitorFilters": { "newCount": 2, "sharedCount": 2 },
      "watchingFilters": null,
      "withFilter": null
    }
    """#

    static let libraryEmpty = #"""
    {
      "before": 0,
      "bulkAction": null,
      "counts": { "all": 0, "favourites": 0, "finished": 0, "stopped": 0, "upToDate": 0, "watching": 0, "watchlist": 0 },
      "defaultShelf": "watching",
      "description": "Every series you’re in the middle of, last watched first.",
      "earlierLabel": null,
      "empty": {
        "body": "Start watching any series to see it on this shelf.",
        "suggestions": [
          {
            "backdropColor": "#1c2223",
            "inFavourites": false,
            "onWatchlist": false,
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
            "seriesId": 95396,
            "slug": "severance",
            "title": "Severance"
          }
        ],
        "suggestionsKind": "popular",
        "title": "Nothing here yet"
      },
      "episodesCount": 0,
      "filter": null,
      "finishedCount": 0,
      "fromLetter": null,
      "isOwner": true,
      "items": [],
      "letters": [],
      "nextCursor": null,
      "prevCursor": null,
      "q": "",
      "shelf": "watching",
      "sort": "last",
      "sorts": [],
      "title": "Watching",
      "total": 0,
      "username": "nina",
      "visitorFilters": null,
      "watchingFilters": null,
      "withFilter": null
    }
    """#

    /// Day zero's shelf as the App API answers it (`libraryAnswer.ts`): each
    /// shelf's own words and first step: Watchlist's popular series,
    /// Finished's "Seen any of these?", Favourites' finished series (none on
    /// day zero), Watching's Up next pick.
    static func libraryEmpty(for url: URL) -> String {
        let shelf = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first { $0.name == "shelf" }?.value ?? "watching"
        guard var answer = (try? JSONSerialization.jsonObject(with: Data(libraryEmpty.utf8))) as? [String: Any],
              var empty = answer["empty"] as? [String: Any]
        else { return libraryEmpty }
        let popular = empty["suggestions"] ?? []
        let (title, body, kind, suggestions): (String, String, Any, Any) = switch shelf {
        case "watchlist": ("All clear. Everything you saved, you’ve started.", "", "popular", popular)
        case "finished": ("Nothing finished yet", "Series you watch to the end land here.", "seen", popular)
        case "favourites": ("No favourites yet", "Your favourite series lead your profile.", "favourites", [Any]())
        case "stopped": ("Nothing stopped", "When you stop a series, it keeps your place here.", NSNull(), [Any]())
        case "all": ("Nothing here yet", "Every series you mark, save or favourite lands here once.", NSNull(), [Any]())
        default: ("Nothing in progress", "Start a series and it opens here.", "pick-hero", [Any]())
        }
        empty["title"] = title
        empty["body"] = body
        empty["suggestionsKind"] = kind
        empty["suggestions"] = suggestions
        answer["empty"] = empty
        guard let data = try? JSONSerialization.data(withJSONObject: answer) else { return libraryEmpty }
        return String(decoding: data, as: UTF8.self)
    }

    static let calendarOwner = #"""
    {
      "days": [
        {
          "allHeld": false,
          "date": "2026-12-04",
          "daysToGo": -4,
          "episodeCount": 4,
          "hasFinale": false,
          "hasPremiere": true,
          "summary": "2 series · 4 episodes · 1 premiere",
          "tickets": [
            {
              "code": "S03E01",
              "dateText": "Fri Dec 4",
              "episode": 1,
              "episodesCount": 3,
              "held": false,
              "kind": "premiere",
              "label": "Season 3 premiere",
              "note": "First 3 episodes",
              "onWatchlist": true,
              "release": "weekly",
              "season": 3,
              "seriesId": 136315
            },
            {
              "code": "S01E05",
              "dateText": "Fri Dec 4",
              "episode": 5,
              "episodesCount": 1,
              "held": false,
              "kind": "episode",
              "label": "Episode 5",
              "note": "Weekly",
              "onWatchlist": false,
              "release": "weekly",
              "season": 1,
              "seriesId": 250308
            }
          ]
        },
        {
          "allHeld": true,
          "date": "2026-12-08",
          "daysToGo": 0,
          "episodeCount": 1,
          "hasFinale": false,
          "hasPremiere": false,
          "summary": "1 series · 1 episode",
          "tickets": [
            {
              "code": "S04E01",
              "dateText": "Tue Dec 8",
              "episode": 1,
              "episodesCount": 1,
              "held": true,
              "kind": "episode",
              "label": "Episode 1",
              "note": "Waiting to binge",
              "onWatchlist": false,
              "release": "weekly",
              "season": 4,
              "seriesId": 79744
            }
          ]
        },
        {
          "allHeld": false,
          "date": "2026-12-10",
          "daysToGo": 2,
          "episodeCount": 1,
          "hasFinale": false,
          "hasPremiere": true,
          "summary": "1 series · 1 premiere",
          "tickets": [
            {
              "code": "S04E02",
              "dateText": "Thu Dec 10",
              "episode": 2,
              "episodesCount": 1,
              "held": false,
              "kind": "premiere",
              "label": "Season 4 premiere",
              "note": "Weekly",
              "onWatchlist": true,
              "release": "weekly",
              "season": 4,
              "seriesId": 130853
            }
          ]
        },
        {
          "allHeld": false,
          "date": "2026-12-14",
          "daysToGo": 6,
          "episodeCount": 2,
          "hasFinale": true,
          "hasPremiere": false,
          "summary": "1 series · finale",
          "tickets": [
            {
              "code": "S02E10",
              "dateText": "Mon Dec 14",
              "episode": 10,
              "episodesCount": 1,
              "held": false,
              "kind": "finale",
              "label": "Season finale",
              "note": "Weekly",
              "onWatchlist": false,
              "release": "weekly",
              "season": 2,
              "seriesId": 95396
            }
          ]
        }
      ],
      "from": "2026-12-01",
      "isOwner": true,
      "months": [
        { "hasHeld": true, "key": "2026-12", "label": "December", "shows": 5, "summary": "5 series · 8 episodes · 2 premieres", "year": 2026 },
        { "hasHeld": false, "key": "2027-01", "label": "January", "shows": 0, "summary": "Nothing dated yet", "year": 2027 }
      ],
      "noDateYet": {
        "listed": [
          {
            "confidence": "high",
            "estimateCode": "S04",
            "estimateWords": "probably 2027",
            "lastAiredText": "Last aired Feb 2025",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
            "seriesId": 136315,
            "slug": "the-bear",
            "title": "The Bear"
          },
          {
            "confidence": "medium",
            "estimateCode": "S02",
            "estimateWords": "likely late 2027",
            "lastAiredText": "Last aired May 2025",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
            "seriesId": 250308,
            "slug": "cupertino",
            "title": "Cupertino"
          }
        ],
        "renewed": [
          {
            "confidence": "medium",
            "estimateCode": "S03",
            "estimateWords": "probably 2027",
            "lastAiredText": "Last aired Mar 2025",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
            "seriesId": 95396,
            "slug": "severance",
            "title": "Severance"
          },
          {
            "confidence": "low",
            "estimateCode": "",
            "estimateWords": "Renewed · 2 years between seasons",
            "lastAiredText": "Last aired Jun 2024",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
            "seriesId": 70523,
            "slug": "dark",
            "title": "Dark"
          },
          {
            "confidence": "low",
            "estimateCode": "",
            "estimateWords": "Renewed · 2 years between seasons",
            "lastAiredText": "Last aired Jan 2024",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
            "seriesId": 87108,
            "slug": "chernobyl",
            "title": "Chernobyl"
          },
          {
            "confidence": "high",
            "estimateCode": "S02",
            "estimateWords": "probably spring 2027",
            "lastAiredText": "Last aired Nov 2025",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/jgfHT7oLJtBDlRABiTTEp2AEret.jpg",
            "seriesId": 259496,
            "slug": "the-lowdown",
            "title": "The Lowdown"
          }
        ],
        "total": 6
      },
      "shows": [
        {
          "backdropColor": "#603b20",
          "movedFrom": null,
          "onWatchlist": true,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/6M74FnsJEB2cl6w5tUMKgxvmUSm.jpg",
          "provider": { "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg", "name": "Apple TV" },
          "seriesId": 130853,
          "slug": "bad-monkey",
          "title": "Bad Monkey"
        },
        {
          "backdropColor": "#282818",
          "movedFrom": null,
          "onWatchlist": true,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
          "provider": { "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" },
          "seriesId": 136315,
          "slug": "the-bear",
          "title": "The Bear"
        },
        {
          "backdropColor": "#1c2223",
          "movedFrom": null,
          "onWatchlist": false,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
          "provider": { "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg", "name": "Apple TV" },
          "seriesId": 95396,
          "slug": "severance",
          "title": "Severance"
        },
        {
          "backdropColor": "#18242c",
          "movedFrom": null,
          "onWatchlist": false,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
          "provider": { "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" },
          "seriesId": 250308,
          "slug": "cupertino",
          "title": "Cupertino"
        },
        {
          "backdropColor": "#242220",
          "movedFrom": null,
          "onWatchlist": false,
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
          "provider": null,
          "seriesId": 79744,
          "slug": "the-rookie",
          "title": "The Rookie"
        }
      ],
      "summary": "5 series this month · 6 no date yet",
      "to": "2027-01-31",
      "today": "2026-12-08",
      "username": "alex"
    }
    """#

    static let historyOwner = #"""
    {
      "cameFrom": {
        "active": null,
        "activeCount": null,
        "activeLabel": null,
        "sources": [
          {
            "count": 14,
            "id": "appletv-sync",
            "label": "Apple TV sync",
            "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg",
            "name": "Apple TV"
          },
          {
            "count": 8,
            "id": "netflix-sync",
            "label": "Netflix sync",
            "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg",
            "name": "Netflix"
          },
          {
            "count": 4,
            "id": "here",
            "label": "Marked here",
            "logo": null,
            "name": "Marked here"
          }
        ],
        "totalCount": 26,
        "unknownLine": "142 older marks have no source to show."
      },
      "episodesCount": 168,
      "filterZero": null,
      "isOwner": true,
      "jump": {
        "thisWeek": { "count": 7, "latestLabel": "Today" },
        "years": [
          {
            "count": 118,
            "months": [
              { "count": 8, "key": "2026-12", "label": "December 2026", "runtimeText": "6h 40m", "shortLabel": "Dec" },
              { "count": 21, "key": "2026-11", "label": "November 2026", "runtimeText": "16h 10m", "shortLabel": "Nov" }
            ],
            "year": 2026
          },
          {
            "count": 50,
            "months": [
              { "count": 19, "key": "2025-12", "label": "December 2025", "runtimeText": "14h 15m", "shortLabel": "Dec" }
            ],
            "year": 2025
          }
        ]
      },
      "months": [
        {
          "days": [
            {
              "day": 9,
              "key": "2026-12-09",
              "rows": [
                {
                  "runtimeMinutes": 59,
                  "backdropColor": "#1c2223",
                  "bulk": false,
                  "countText": null,
                  "episodes": [
                    { "runtimeMinutes": 59, "code": "S02E03", "episode": 3, "key": "2:3:1", "runtimeText": "59m", "season": 2, "source": { "id": "bbc-sync", "label": "BBC iPlayer sync", "logo": null, "name": "BBC iPlayer" }, "title": "Episode 3" }
                  ],
                  "episodeTitle": "Episode 3",
                  "isNewToYou": false,
                  "key": "2026-12-09:132400",
                  "onWatchlist": false,
                  "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
                  "range": "S02E03",
                  "runtimeText": "59m",
                  "season": 2,
                  "seriesId": 132400,
                  "slug": "the-responder",
                  "source": { "id": "bbc-sync", "label": "BBC iPlayer sync", "logo": null, "name": "BBC iPlayer" },
                  "title": "The Responder"
                },
                {
                  "runtimeMinutes": 58,
                  "backdropColor": "#282818",
                  "bulk": false,
                  "countText": null,
                  "episodes": [
                    { "runtimeMinutes": 58, "code": "S01E04", "episode": 4, "key": "1:4:1", "runtimeText": "58m", "season": 1, "source": { "id": "bbc-sync", "label": "BBC iPlayer sync", "logo": null, "name": "BBC iPlayer" }, "title": "The Ferry Across the Mersey" }
                  ],
                  "episodeTitle": "The Ferry Across the Mersey",
                  "isNewToYou": false,
                  "key": "2026-12-09:250307",
                  "onWatchlist": false,
                  "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
                  "range": "S01E04",
                  "runtimeText": "58m",
                  "season": 1,
                  "seriesId": 250307,
                  "slug": "this-city-is-ours",
                  "source": { "id": "bbc-sync", "label": "BBC iPlayer sync", "logo": null, "name": "BBC iPlayer" },
                  "title": "This City Is Ours"
                },
                {
                  "runtimeMinutes": 62,
                  "backdropColor": "#1c2223",
                  "bulk": false,
                  "countText": null,
                  "episodes": [
                    { "runtimeMinutes": 62, "code": "S01E07", "episode": 7, "key": "1:7:1", "runtimeText": "1h 2m", "season": 1, "source": { "id": "bbc-sync", "label": "BBC iPlayer sync", "logo": null, "name": "BBC iPlayer" }, "title": "Episode 7" }
                  ],
                  "episodeTitle": "Episode 7",
                  "isNewToYou": false,
                  "key": "2026-12-09:222766",
                  "onWatchlist": false,
                  "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
                  "range": "S01E07",
                  "runtimeText": "1h 2m",
                  "season": 1,
                  "seriesId": 222766,
                  "slug": "the-day-of-the-jackal",
                  "source": { "id": "bbc-sync", "label": "BBC iPlayer sync", "logo": null, "name": "BBC iPlayer" },
                  "title": "The Day of the Jackal"
                }
              ],
              "weekday": "Wed"
            },
            {
              "day": 8,
              "key": "2026-12-08",
              "rows": [
                {
                  "runtimeMinutes": 67,
                  "backdropColor": "#282818",
                  "bulk": false,
                  "countText": "2 episodes",
                  "episodes": [
                    { "runtimeMinutes": 32, "code": "S03E03", "episode": 3, "key": "3:3:1", "runtimeText": "32m", "season": 3, "source": { "id": "netflix-sync", "label": "Netflix sync", "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" }, "title": "Doors" },
                    { "runtimeMinutes": 35, "code": "S03E04", "episode": 4, "key": "3:4:2", "runtimeText": "35m", "season": 3, "source": { "id": "netflix-sync", "label": "Netflix sync", "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" }, "title": "Violet" }
                  ],
                  "episodeTitle": null,
                  "isNewToYou": false,
                  "key": "2026-12-08:136315",
                  "onWatchlist": false,
                  "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
                  "range": "S03E03–E04",
                  "runtimeText": "1h 7m",
                  "season": 3,
                  "seriesId": 136315,
                  "slug": "the-bear",
                  "source": { "id": "netflix-sync", "label": "Netflix sync", "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "name": "Netflix" },
                  "title": "The Bear"
                },
                {
                  "runtimeMinutes": 248,
                  "backdropColor": "#1c2223",
                  "bulk": true,
                  "countText": "5 episodes",
                  "episodes": [
                    { "runtimeMinutes": 49, "code": "S02E01", "episode": 1, "key": "2:1:1", "runtimeText": "49m", "season": 2, "source": null, "title": "Hello, Ms. Cobel" },
                    { "runtimeMinutes": 47, "code": "S02E02", "episode": 2, "key": "2:2:2", "runtimeText": "47m", "season": 2, "source": null, "title": "Goodbye, Mrs. Selvig" },
                    { "runtimeMinutes": 52, "code": "S02E03", "episode": 3, "key": "2:3:3", "runtimeText": "52m", "season": 2, "source": null, "title": "Who Is Alive?" },
                    { "runtimeMinutes": 54, "code": "S02E04", "episode": 4, "key": "2:4:4", "runtimeText": "54m", "season": 2, "source": null, "title": "Woe’s Hollow" },
                    { "runtimeMinutes": 46, "code": "S02E05", "episode": 5, "key": "2:5:5", "runtimeText": "46m", "season": 2, "source": null, "title": "Trojan’s Horse" }
                  ],
                  "episodeTitle": null,
                  "isNewToYou": false,
                  "key": "2026-12-08:95396",
                  "onWatchlist": false,
                  "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
                  "range": "S02E01–E05",
                  "runtimeText": "4h 8m",
                  "season": 2,
                  "seriesId": 95396,
                  "slug": "severance",
                  "source": { "id": "appletv-sync", "label": "Apple TV sync", "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg", "name": "Apple TV" },
                  "title": "Severance"
                }
              ],
              "weekday": "Tue"
            },
            {
              "day": 6,
              "key": "2026-12-06",
              "rows": [
                {
                  "runtimeMinutes": 72,
                  "backdropColor": "#1d2624",
                  "bulk": false,
                  "countText": null,
                  "episodes": [
                    { "runtimeMinutes": 72, "code": "S01E05", "episode": 5, "key": "1:5:1", "runtimeText": "1h 12m", "season": 1, "source": null, "title": "Vichnaya Pamyat" }
                  ],
                  "episodeTitle": "Vichnaya Pamyat",
                  "isNewToYou": false,
                  "key": "2026-12-06:87108",
                  "onWatchlist": false,
                  "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
                  "range": "S01E05",
                  "runtimeText": "1h 12m",
                  "season": 1,
                  "seriesId": 87108,
                  "slug": "chernobyl",
                  "source": { "id": "here", "label": "Marked here", "logo": null, "name": "Marked here" },
                  "title": "Chernobyl"
                }
              ],
              "weekday": "Sun"
            }
          ],
          "key": "2026-12",
          "summary": "8 episodes · 6h 27m",
          "title": "December 2026"
        }
      ],
      "newerMonth": null,
      "nextCursor": null,
      "timeZone": "Europe/London",
      "undatedCount": 0,
      "undatedLine": null,
      "username": "alex"
    }
    """#

    static let circleOwner = #"""
    {
      "capped": false,
      "copy": {
        "capped": null,
        "counts": "3 following · 1 follower",
        "description": "The people you follow, closest taste first. A row opens their profile.",
        "followers": { "count": 1, "empty": null, "title": "Follows you" },
        "following": {
          "count": 3,
          "empty": { "line": "Follow someone from their profile; the person below already follows you.", "title": "You don’t follow anyone yet" },
          "title": "You follow"
        },
        "matchKey": {
          "text": "Series you both favourited count 3, both finished 2, any other shared series 1. Under 5 shared series there is no level yet.",
          "title": "How a match is made"
        },
        "title": "Circle"
      },
      "followerCount": 2,
      "followingCount": 3,
      "isOwner": true,
      "kind": "owner",
      "ownerFollowers": [
        {
          "following": false,
          "followsYou": true,
          "id": "01STUBSAM00000000000000000",
          "level": null,
          "levelWord": null,
          "proofLine": "Not enough shared yet: 2 series",
          "sharedCount": 2,
          "sharedLine": "2 shared series",
          "tags": [],
          "username": "sam",
          "watching": { "seriesId": 95396, "slug": "severance", "title": "Severance" }
        }
      ],
      "ownerFollowing": [
        {
          "following": true,
          "followsYou": true,
          "id": "01STUBMARA0000000000000000",
          "level": "super",
          "levelWord": "Super match",
          "proofLine": "You both like Severance and watch The Bear",
          "sharedCount": 24,
          "sharedLine": "24 shared series",
          "tags": [ "Follows you" ],
          "username": "mara",
          "watching": { "seriesId": 136315, "slug": "the-bear", "title": "The Bear" }
        },
        {
          "following": true,
          "followsYou": false,
          "id": "01STUBIVO00000000000000000",
          "level": "high",
          "levelWord": "High match",
          "proofLine": "You both finished Dark and Chernobyl",
          "sharedCount": 14,
          "sharedLine": "14 shared series",
          "tags": [],
          "username": "ivo",
          "watching": { "seriesId": 70523, "slug": "dark", "title": "Dark" }
        },
        {
          "following": true,
          "followsYou": false,
          "id": "01STUBLENA0000000000000000",
          "level": "medium",
          "levelWord": "Medium match",
          "proofLine": "7 series in common",
          "sharedCount": 7,
          "sharedLine": "7 shared series",
          "tags": [],
          "username": "lena",
          "watching": null
        }
      ],
      "username": "alex",
      "visitorFollowers": null,
      "visitorFollowing": null
    }
    """#

    static let circleVisitor = #"""
    {
      "capped": false,
      "copy": {
        "capped": null,
        "counts": "1 following · 1 follower",
        "description": "Who mara follows, and who follows them. Your own match with each person is on their profile.",
        "followers": { "count": 1, "empty": { "line": null, "title": "Nobody follows mara yet" }, "title": "Follows mara" },
        "following": { "count": 1, "empty": { "line": null, "title": "mara doesn’t follow anyone yet" }, "title": "mara follows" },
        "matchKey": null,
        "title": "mara’s circle"
      },
      "followerCount": 1,
      "followingCount": 1,
      "isOwner": false,
      "kind": "visitor",
      "ownerFollowers": [],
      "ownerFollowing": [],
      "username": "mara",
      "visitorFollowers": {
        "items": [
          {
            "id": "01STUBALEX0000000000000000",
            "isFollower": false,
            "isFollowing": false,
            "isMe": true,
            "tags": [ "It’s you" ],
            "username": "alex",
            "watching": { "seriesId": 136315, "slug": "the-bear", "title": "The Bear" }
          }
        ],
        "nextCursor": null
      },
      "visitorFollowing": {
        "items": [
          {
            "id": "01STUBIVO00000000000000000",
            "isFollower": false,
            "isFollowing": true,
            "isMe": false,
            "tags": [],
            "username": "ivo",
            "watching": { "seriesId": 95396, "slug": "severance", "title": "Severance" }
          }
        ],
        "nextCursor": null
      }
    }
    """#

    static let socialFollowing = #"""
    {
      "items": [
        {
          "id": "01STUBMARA0000000000000000",
          "isFollower": true,
          "isFollowing": true,
          "isMe": false,
          "tags": [],
          "username": "mara",
          "watching": { "seriesId": 95396, "slug": "severance", "title": "Severance" }
        }
      ],
      "nextCursor": null
    }
    """#

    static let socialFollowers = #"""
    {
      "items": [
        {
          "id": "01STUBSAM00000000000000000",
          "isFollower": true,
          "isFollowing": false,
          "isMe": false,
          "tags": [],
          "username": "sam",
          "watching": { "seriesId": 136315, "slug": "the-bear", "title": "The Bear" }
        }
      ],
      "nextCursor": null
    }
    """#

    static let ledgerShow = #"""
    {
      "holes": [
        {
          "airDate": "2024-06-27",
          "airDateText": "Aired Jun 2024",
          "code": "S03E04",
          "episode": 4,
          "season": 3,
          "title": "Violet"
        }
      ],
      "openCount": 1,
      "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
      "seasonCount": 3,
      "seasons": [
        { "episodeCount": 8, "runs": [{ "from": 1, "kind": "watched", "to": 8 }], "season": 1 },
        { "episodeCount": 10, "runs": [{ "from": 1, "kind": "watched", "to": 10 }], "season": 2 },
        {
          "episodeCount": 10,
          "runs": [
            { "from": 1, "kind": "watched", "to": 3 },
            { "from": 4, "kind": "gap", "to": 4 },
            { "from": 5, "kind": "watched", "to": 10 }
          ],
          "season": 3
        }
      ],
      "seriesId": 136315,
      "slug": "the-bear",
      "title": "The Bear"
    }
    """#

    /// The year's Stats: the current year's answer as `year`'s, so a year
    /// switch lands under the year asked for (the server's year, never 2026
    /// for every year).
    static func stats(year: Int?) -> String {
        guard let year, year != 2026,
              let data = statsCurrent.data(using: .utf8),
              var answer = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        else { return statsCurrent }
        answer["year"] = year
        answer["isCurrentYear"] = false
        answer["hasShareCard"] = false
        answer["shareCardPath"] = NSNull()
        guard let patched = try? JSONSerialization.data(withJSONObject: answer) else { return statsCurrent }
        return String(decoding: patched, as: UTF8.self)
    }

    static let statsCurrent = #"""
    {
      "biggestNight": {
        "alsoBigText": "Also big: Wed Nov 18 (5 episodes · 4h 12m)",
        "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sGbaYFECaPLnwSsYijbek9UsTGY.jpg",
        "backdropColor": "#1c2223",
        "bingeText": "Longest binge: 4h 48m straight through Season 2",
        "countText": "6 episodes",
        "dateText": "Thu Jan 1",
        "logo": "",
        "logoRatio": null,
        "nightLine": "Opening run of Season 2 in one evening",
        "range": "S02E01–E06",
        "runtimeText": "4h 48m",
        "seriesId": 95396,
        "slug": "severance",
        "title": "Severance"
      },
      "countries": {
        "items": [
          { "code": "US", "count": 28, "fraction": 1.0, "name": "United States" },
          { "code": "GB", "count": 14, "fraction": 0.5, "name": "United Kingdom" },
          { "code": "DE", "count": 6, "fraction": 0.21, "name": "Germany" },
          { "code": "JP", "count": 4, "fraction": 0.14, "name": "Japan" },
          { "code": "KR", "count": 3, "fraction": 0.11, "name": "South Korea" },
          { "code": "NL", "count": 2, "fraction": 0.07, "name": "Netherlands" },
          { "code": "FR", "count": 1, "fraction": 0.04, "name": "France" }
        ],
        "totalCount": 7
      },
      "empty": false,
      "everyDay": {
        "activeDays": 186,
        "busiestDayText": "Busiest day Thu Jan 1 · 6 episodes",
        "busiestWeekText": "Busiest week Sep 7–13 · 16 episodes",
        "days": [
          { "count": 6, "date": "2026-01-01", "step": 4 },
          { "count": 2, "date": "2026-01-03", "step": 2 },
          { "count": 4, "date": "2026-01-08", "step": 3 },
          { "count": 1, "date": "2026-01-12", "step": 1 },
          { "count": 3, "date": "2026-02-04", "step": 3 },
          { "count": 2, "date": "2026-02-14", "step": 2 },
          { "count": 5, "date": "2026-03-08", "step": 4 },
          { "count": 2, "date": "2026-03-12", "step": 2 },
          { "count": 3, "date": "2026-04-06", "step": 3 },
          { "count": 1, "date": "2026-05-19", "step": 1 },
          { "count": 4, "date": "2026-06-21", "step": 3 },
          { "count": 3, "date": "2026-07-11", "step": 3 },
          { "count": 5, "date": "2026-08-15", "step": 4 },
          { "count": 6, "date": "2026-09-09", "step": 4 },
          { "count": 4, "date": "2026-09-10", "step": 3 },
          { "count": 3, "date": "2026-10-17", "step": 3 },
          { "count": 4, "date": "2026-11-18", "step": 3 },
          { "count": 2, "date": "2026-12-06", "step": 2 },
          { "count": 4, "date": "2026-12-08", "step": 3 }
        ],
        "monthlyCounts": [28, 22, 34, 24, 18, 30, 32, 26, 42, 36, 31, 24],
        "streakText": "15 days in a row"
      },
      "finished": {
        "items": [
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
            "backdropColor": "#1d2624",
            "facts": ["1 season", "Miniseries"],
            "finishedDateText": "Finished Mar 12",
            "logo": "",
            "logoRatio": null,
            "runtimeText": "5h 31m",
            "seriesId": 87108,
            "slug": "chernobyl",
            "title": "Chernobyl"
          },
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sGbaYFECaPLnwSsYijbek9UsTGY.jpg",
            "backdropColor": "#1c2223",
            "facts": ["3 seasons", "Ended"],
            "finishedDateText": "Finished Jul 20",
            "logo": "",
            "logoRatio": null,
            "runtimeText": "22h 40m",
            "seriesId": 70523,
            "slug": "dark",
            "title": "Dark"
          },
          {
            "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sGbaYFECaPLnwSsYijbek9UsTGY.jpg",
            "backdropColor": "#282818",
            "facts": ["3 seasons", "Returning"],
            "finishedDateText": "Finished Oct 17",
            "logo": "",
            "logoRatio": null,
            "runtimeText": "16h 15m",
            "seriesId": 136315,
            "slug": "the-bear",
            "title": "The Bear"
          }
        ],
        "totalCount": 14
      },
      "firstAndLast": {
        "first": {
          "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sGbaYFECaPLnwSsYijbek9UsTGY.jpg",
          "backdropColor": "#1c2223",
          "code": "S01E01",
          "dateText": "Jan 1",
          "episodeTitle": "Good News About Hell",
          "logo": "",
          "providerLogo": null,
          "runtimeText": "57m",
          "seriesId": 95396,
          "slug": "severance",
          "still": "",
          "title": "Severance"
        },
        "last": {
          "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/eCNkqS4OWVKmPTjFmL2CWYhlVOL.jpg",
          "backdropColor": "#282818",
          "code": "S03E04",
          "dateText": "Dec 8",
          "episodeTitle": "Violet",
          "logo": "",
          "providerLogo": null,
          "runtimeText": "35m",
          "seriesId": 136315,
          "slug": "the-bear",
          "still": "",
          "title": "The Bear"
        }
      },
      "genres": [
        { "count": 148, "fraction": 1.0, "name": "Drama", "slug": "drama" },
        { "count": 96, "fraction": 0.65, "name": "Sci-Fi & Fantasy", "slug": "sci-fi" },
        { "count": 82, "fraction": 0.55, "name": "Comedy", "slug": "comedy" },
        { "count": 64, "fraction": 0.43, "name": "Mystery", "slug": "mystery" },
        { "count": 48, "fraction": 0.32, "name": "Crime", "slug": "crime" },
        { "count": 29, "fraction": 0.2, "name": "Documentary", "slug": "documentary" }
      ],
      "glance": {
        "currentWeekIndex": 48,
        "headline": null,
        "peakWeekIndex": 36,
        "sentence": "347 episodes of 48 series so far, 12d 6h of TV. Mostly Drama and Sci-Fi & Fantasy, mostly on Apple TV.",
        "streakBracket": { "endWeek": 32, "label": "15 days in a row", "startWeek": 26 },
        "tiles": [
          { "deltaText": "8% vs. 2025", "deltaTone": "cyan", "id": "runtime", "label": "Total runtime", "subtext": null, "value": "12d 6h" },
          { "deltaText": "12% vs. 2025", "deltaTone": "cyan", "id": "episodes", "label": "Episodes watched", "subtext": null, "value": "347" },
          { "deltaText": "5% vs. 2025", "deltaTone": "pink", "id": "average", "label": "Average per day", "subtext": null, "value": "1.1" },
          { "deltaText": "4 more vs. 2025", "deltaTone": "cyan", "id": "series", "label": "Series tracked", "subtext": null, "value": "48" },
          { "deltaText": "3 days longer", "deltaTone": "cyan", "id": "streak", "label": "Longest streak", "subtext": null, "value": "15 days" },
          { "deltaText": "2 more vs. 2025", "deltaTone": "cyan", "id": "favourites", "label": "Added to favourites", "subtext": null, "value": "6" }
        ],
        "weeklyCounts": [
          8, 6, 4, 3, 7, 9, 5, 4, 8, 10, 6, 5, 4,
          7, 5, 6, 3, 2, 5, 8, 9, 6, 7, 5, 8, 6,
          10, 11, 9, 12, 8, 10, 9, 7, 6, 8, 16, 11, 9,
          8, 6, 7, 9, 10, 8, 7, 6, 8, 5, 0, 0, 0, 0
        ]
      },
      "hasShareCard": true,
      "identity": {
        "createdAt": "2024-03-14T10:00:00.000Z",
        "episodesCount": 412,
        "finishedCount": 19,
        "followersCount": 6,
        "following": null,
        "followingCount": 8,
        "followsYou": false,
        "id": "01STUBALEX0000000000000000",
        "isDayZero": false,
        "isOwner": true,
        "username": "alex",
        "watchesOn": [],
        "watchesOnExtra": 0
      },
      "isCurrentYear": true,
      "latestNonEmptyYear": 2026,
      "newOrBack": {
        "backCount": 19,
        "backPosters": [
          {
            "backdropColor": "#282818",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
            "seriesId": 136315,
            "slug": "the-bear",
            "title": "The Bear"
          },
          {
            "backdropColor": "#1c2223",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
            "seriesId": 95396,
            "slug": "severance",
            "title": "Severance"
          },
          {
            "backdropColor": "#1d2624",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
            "seriesId": 87108,
            "slug": "chernobyl",
            "title": "Chernobyl"
          }
        ],
        "firstTimeCount": 29,
        "firstTimePosters": [
          {
            "backdropColor": "#1c2223",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
            "seriesId": 70523,
            "slug": "dark",
            "title": "Dark"
          },
          {
            "backdropColor": "#603b20",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/6M74FnsJEB2cl6w5tUMKgxvmUSm.jpg",
            "seriesId": 130853,
            "slug": "bad-monkey",
            "title": "Bad Monkey"
          },
          {
            "backdropColor": "#242220",
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70kTz0OmjjZe7zHvIDrq2iKW7PJ.jpg",
            "seriesId": 79744,
            "slug": "the-rookie",
            "title": "The Rookie"
          }
        ]
      },
      "popularUnwatched": [
        {
          "backdropColor": "#1c2223",
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
          "seriesId": 70523,
          "slug": "dark",
          "title": "Dark",
          "year": "2017"
        },
        {
          "backdropColor": "#18242c",
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/70AhJpOqU2oKyQF2paJA764CSje.jpg",
          "seriesId": 250308,
          "slug": "cupertino",
          "title": "Cupertino",
          "year": "2026"
        },
        {
          "backdropColor": "#242220",
          "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/jgfHT7oLJtBDlRABiTTEp2AEret.jpg",
          "seriesId": 259496,
          "slug": "the-lowdown",
          "title": "The Lowdown",
          "year": "2025"
        }
      ],
      "services": {
        "unused": [
          {
            "logo": "https://image.tmdb.org/t/p/w92/7d3v2w65v6c03w68d9w7n9h8w9.jpg",
            "name": "Paramount+",
            "statusLong": "In your services",
            "statusShort": "Listed"
          }
        ],
        "used": [
          {
            "count": 124,
            "fraction": 1.0,
            "logo": "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg",
            "name": "Apple TV",
            "statusKind": "synced",
            "statusLong": "Synced from Apple TV",
            "statusShort": "Synced",
            "subtitle": "Severance, Bad Monkey",
            "topShows": ["Severance", "Bad Monkey"]
          },
          {
            "count": 88,
            "fraction": 0.71,
            "logo": "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg",
            "name": "Netflix",
            "statusKind": "listed",
            "statusLong": "In your services",
            "statusShort": "Listed",
            "subtitle": "The Bear, Dark",
            "topShows": ["The Bear", "Dark"]
          }
        ],
        "usedCount": 2
      },
      "shareCardPath": "/u/alex/stats/2026",
      "shows": {
        "items": [
          {
            "months": "Jan – Nov",
            "rank": 1,
            "activeWeeks": [0, 1, 4, 8, 12, 16, 20, 26, 30, 36, 40, 48],
            "backdropColor": "#1c2223",
            "episodeCount": 24,
            "firstWeek": 0,
            "lastWeek": 48,
            "orderIndex": 0,
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
            "runtimeText": "21h 20m",
            "seriesId": 95396,
            "slug": "severance",
            "status": "still-watching",
            "title": "Severance",
            "totalMinutes": 1280
          },
          {
            "months": "Feb – Nov",
            "rank": 2,
            "activeWeeks": [6, 7, 10, 14, 24, 38, 42, 46, 48],
            "backdropColor": "#282818",
            "episodeCount": 18,
            "firstWeek": 6,
            "lastWeek": 48,
            "orderIndex": 1,
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
            "runtimeText": "11h 10m",
            "seriesId": 136315,
            "slug": "the-bear",
            "status": "still-watching",
            "title": "The Bear",
            "totalMinutes": 670
          },
          {
            "months": "Feb – Mar",
            "rank": 3,
            "activeWeeks": [8, 9, 10, 11],
            "backdropColor": "#1d2624",
            "episodeCount": 5,
            "firstWeek": 8,
            "lastWeek": 11,
            "orderIndex": 2,
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
            "runtimeText": "5h 31m",
            "seriesId": 87108,
            "slug": "chernobyl",
            "status": "finished",
            "title": "Chernobyl",
            "totalMinutes": 331
          },
          {
            "months": "Jun – Jul",
            "rank": 0,
            "activeWeeks": [22, 23, 25, 26, 27, 29],
            "backdropColor": "#1c2223",
            "episodeCount": 26,
            "firstWeek": 22,
            "lastWeek": 29,
            "orderIndex": 3,
            "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
            "runtimeText": "22h 40m",
            "seriesId": 70523,
            "slug": "dark",
            "status": "finished",
            "title": "Dark",
            "totalMinutes": 1360
          }
        ],
        "totalCount": 48
      },
      "when": {
        "bulkNote": null,
        "daytimeText": "32% daytime",
        "headline": "Mostly evenings around 21:00",
        "hours": [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 1, 0, 2, 3, 2, 1, 2, 3, 6, 12, 18, 22, 14, 5],
        "nightShareText": "68% evening",
        "weekdays": [12, 14, 10, 16, 18, 12, 10]
      },
      "year": 2026,
      "years": [
        { "episodeCount": 347, "weeklyCounts": [8, 6, 4, 3, 7, 9, 5, 4, 8, 10, 6, 5, 4, 7, 5, 6, 3, 2, 5, 8, 9, 6, 7, 5, 8, 6, 10, 11, 9, 12, 8, 10, 9, 7, 6, 8, 16, 11, 9, 8, 6, 7, 9, 10, 8, 7, 6, 8, 5], "year": 2026 },
        { "episodeCount": 318, "weeklyCounts": [5, 7, 6, 8, 4, 5, 9, 7, 6, 4, 5, 8, 6, 7, 5, 9, 8, 6, 5, 7, 6, 8, 9, 7, 5, 6, 8, 7, 6, 5, 4, 6, 7, 8, 6, 5, 7, 8, 9, 6, 7, 5, 6, 8, 7, 6, 5, 4, 6, 7, 5, 4, 3], "year": 2025 },
        { "episodeCount": 144, "weeklyCounts": [0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 5, 3, 6, 4, 5, 3, 4, 5, 6, 4, 5, 3, 4, 2, 3, 4, 5, 6, 4, 3, 5, 4, 3, 2, 4, 5, 3, 4, 5, 4, 3, 4, 5, 6, 4, 3, 5, 4, 3, 4, 3, 2, 1], "year": 2024 }
      ]
    }
    """#

    static func followResult(following: Bool) -> String {
        #"{"followerCount":6,"following":\#(following ? "true" : "false")}"#
    }

    static let bulkResult = #"""
    {
      "counts": { "all": 12, "favourites": 5, "finished": 3, "stopped": 1, "upToDate": 2, "watching": 2, "watchlist": 4 },
      "updatedCount": 1
    }
    """#
}
#endif
