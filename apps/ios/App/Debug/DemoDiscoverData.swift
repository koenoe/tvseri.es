#if DEMO
import Core

/// Discover's demo answers: the App API's contract fixtures as they are
/// (`contract/app/discover*`), so the demo, the snapshots and the UI test
/// draw what the server answers. Any slug of a kind answers its kind's.
/// Generated from the fixtures; regenerate rather than edit.
nonisolated enum DemoDiscoverData {
    static let hub = #"""
{
  "lenses": [
    {
      "description": "Shortest first; a wider tile is a longer watch.",
      "failed": false,
      "id": "duration",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "https://stub.test/img/backdrop/Chernobyl.svg",
          "line": "1,104 miniseries",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Under 6 hours",
          "posters": [],
          "target": {
            "kind": "duration",
            "slug": "under-6-hours"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "6 to 10 hours",
          "lineIcon": "clock",
          "look": "deck",
          "name": "One weekend",
          "posters": [
            "https://stub.test/img/poster/11.22.63.svg",
            "https://stub.test/img/poster/The%20Night%20Manager.svg",
            "https://stub.test/img/poster/Devs.svg"
          ],
          "target": {
            "kind": "duration",
            "slug": "one-weekend"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "About 10 episodes",
          "lineIcon": "season",
          "look": "deck",
          "name": "One season",
          "posters": [
            "https://stub.test/img/poster/Dept.%20Q.svg",
            "https://stub.test/img/poster/Black%20Rabbit.svg",
            "https://stub.test/img/poster/Task.svg"
          ],
          "target": {
            "kind": "duration",
            "slug": "one-season"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.25
          },
          "image": "https://stub.test/img/backdrop/Peaky%20Blinders.svg",
          "line": "5+ seasons",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "The long haul",
          "posters": [],
          "target": {
            "kind": "duration",
            "slug": "long-haul"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "9,870 series",
          "lineIcon": "season",
          "look": "deck",
          "name": "Complete stories",
          "posters": [
            "https://stub.test/img/poster/12%20Monkeys.svg",
            "https://stub.test/img/poster/Travelers.svg",
            "https://stub.test/img/poster/The%20Wire.svg"
          ],
          "target": {
            "kind": "duration",
            "slug": "complete-stories"
          },
          "wordmark": null
        }
      ],
      "title": "Duration"
    },
    {
      "description": "By the decade a series first aired. Opens at now; swipe back in time.",
      "failed": false,
      "id": "decade",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.25
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/ulm1ex4JFYJByyaPyqTr47MFyEQ.jpg",
          "line": "This decade",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "2020s",
          "posters": [],
          "target": {
            "kind": "decade",
            "slug": "2020s"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.25
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/dzq83RHwQcnP6WGJ6YkenIqeaa5.jpg",
          "line": "Peak TV",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "2010s",
          "posters": [],
          "target": {
            "kind": "decade",
            "slug": "2010s"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/aQTtua5pG490fMfeKgtYg5B853e.jpg",
          "line": "The HBO decade",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "2000s",
          "posters": [],
          "target": {
            "kind": "decade",
            "slug": "2000s"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/lNpkvX2s8LGB0mjGODMT4o6Up7j.jpg",
          "line": "Where it started",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "1990s",
          "posters": [],
          "target": {
            "kind": "decade",
            "slug": "1990s"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "2,310 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Before 1990",
          "posters": [],
          "target": {
            "kind": "decade",
            "slug": null
          },
          "wordmark": null
        }
      ],
      "title": "Decade"
    },
    {
      "description": "Where a series was made, and the language it was made in.",
      "failed": false,
      "id": "country",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.25
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/8rvLEmdI4gLrMO1rLqbNdnNcPFE.jpg",
          "line": "7,240 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "United Kingdom",
          "posters": [],
          "target": {
            "kind": "country",
            "slug": "gb"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/3jDXL4Xvj3AzDOF6UH1xeyHW8MH.jpg",
          "line": "2,980 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Germany",
          "posters": [],
          "target": {
            "kind": "country",
            "slug": "de"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/xGexTKCJDkl12dTW4YCBDXWb1AD.jpg",
          "line": "1,650 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Spain",
          "posters": [],
          "target": {
            "kind": "country",
            "slug": "es"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/7nX2uLLaVnFUR6azLDXQsjQBQvI.jpg",
          "line": "5 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Denmark and Sweden",
          "posters": [],
          "target": {
            "kind": "country",
            "slug": "dk"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "By where a series is made",
          "lineIcon": "season",
          "look": "calm",
          "name": "All countries",
          "posters": [],
          "target": {
            "kind": "country",
            "slug": null
          },
          "wordmark": null
        }
      ],
      "title": "Country"
    },
    {
      "description": "Where a series was made, and the language it was made in.",
      "failed": false,
      "id": "language",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/2rmK7mnchw9Xr3XdiTFSxTTLXqv.jpg",
          "line": "16,900 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Japanese",
          "posters": [],
          "target": {
            "kind": "language",
            "slug": "ja"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/1qOA3kMtQO8bjnW8M2smjA8tp10.jpg",
          "line": "9,400 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Spanish",
          "posters": [],
          "target": {
            "kind": "language",
            "slug": "es"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/52YPN3cHpj5cgCCJrsO1bckoUK5.jpg",
          "line": "1,300 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Dutch",
          "posters": [],
          "target": {
            "kind": "language",
            "slug": "nl"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/7hezSIqkDjhP7MNGFN9vRkyWgO9.jpg",
          "line": "3,100 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "German",
          "posters": [],
          "target": {
            "kind": "language",
            "slug": "de"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "By the language it was made in",
          "lineIcon": "season",
          "look": "calm",
          "name": "All languages",
          "posters": [],
          "target": {
            "kind": "language",
            "slug": null
          },
          "wordmark": null
        }
      ],
      "title": "Language"
    },
    {
      "description": "The channel or service that first showed it.",
      "failed": false,
      "id": "network",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/ixgFmf1X59PUZam2qbAfskx2gQr.jpg",
          "line": "244 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Apple TV",
          "posters": [],
          "target": {
            "kind": "network",
            "slug": "apple-tv"
          },
          "wordmark": {
            "ratio": 4,
            "silhouette": true,
            "src": "https://stub.test/img/logo/Apple%20TV.svg"
          }
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/7X1IGIl1JMJ9YFzJymCVoqZbvTR.jpg",
          "line": "412 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "HBO",
          "posters": [],
          "target": {
            "kind": "network",
            "slug": "hbo"
          },
          "wordmark": {
            "ratio": 4,
            "silhouette": true,
            "src": "https://stub.test/img/logo/HBO.svg"
          }
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/8zbAoryWbtH0DKdev8abFAjdufy.jpg",
          "line": "3,100 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Netflix",
          "posters": [],
          "target": {
            "kind": "network",
            "slug": "netflix"
          },
          "wordmark": {
            "ratio": 4,
            "silhouette": true,
            "src": "https://stub.test/img/logo/Netflix.svg"
          }
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "2,950 series",
          "lineIcon": "season",
          "look": "deck",
          "name": "BBC One",
          "posters": [
            "https://image.tmdb.org/t/p/w300_and_h450_bestv2/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg",
            "https://image.tmdb.org/t/p/w300_and_h450_bestv2/1MccRnw41qQjREuZkovqP2UX1i3.jpg",
            "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pBAp7VfKVQKQIiLRJHZSMGtyXAB.jpg"
          ],
          "target": {
            "kind": "network",
            "slug": "bbc-one"
          },
          "wordmark": {
            "ratio": 4,
            "silhouette": false,
            "src": "https://stub.test/img/logo-block/BBC%20One.svg"
          }
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "From AMC to ZDF",
          "lineIcon": "season",
          "look": "calm",
          "name": "All networks",
          "posters": [],
          "target": {
            "kind": "network",
            "slug": null
          },
          "wordmark": null
        }
      ],
      "title": "Network"
    },
    {
      "description": "Themes from TMDB’s keywords, five we keep coming back to.",
      "failed": false,
      "id": "theme",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/dg3OindVAGZBjlT3xYKqIAdukPL.jpg",
          "line": "146 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Dystopia",
          "posters": [],
          "target": {
            "kind": "theme",
            "slug": "dystopia"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "410 series",
          "lineIcon": "season",
          "look": "deck",
          "name": "Time travel",
          "posters": [
            "https://image.tmdb.org/t/p/w300_and_h450_bestv2/1fH41ccMKvgDTbbcCxWWH6fznah.jpg",
            "https://image.tmdb.org/t/p/w300_and_h450_bestv2/w5u1PqBYfDyfrlkxADTA38jYG3I.jpg",
            "https://image.tmdb.org/t/p/w300_and_h450_bestv2/aUVeyeyTrQrSFuUkqLCT8FtV7pp.jpg"
          ],
          "target": {
            "kind": "theme",
            "slug": "time-travel"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/v8YFr8BbU9qsO8PYIulzTeM6Qk.jpg",
          "line": "1,940 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Detectives",
          "posters": [],
          "target": {
            "kind": "theme",
            "slug": "detectives"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.4
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/900tHlUYUkp7Ol04XFSoAaEIXcT.jpg",
          "line": "1,890 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Set in the 1980s",
          "posters": [],
          "target": {
            "kind": "theme",
            "slug": "set-in-the-1980s"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.3
          },
          "image": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/y9ekzkPFmWSqUU3Kj0wHmYUM8qu.jpg",
          "line": "1,130 series",
          "lineIcon": "season",
          "look": "backdrop",
          "name": "Organised crime",
          "posters": [],
          "target": {
            "kind": "theme",
            "slug": "organised-crime"
          },
          "wordmark": null
        }
      ],
      "title": "Theme"
    }
  ],
  "sections": [
    {
      "cards": [],
      "essentials": {
        "all": "All 244 series",
        "logo": {
          "ratio": 4,
          "silhouette": true,
          "src": "https://stub.test/img/logo/Apple%20TV.svg"
        },
        "name": "Apple TV",
        "target": {
          "kind": "network",
          "slug": "apple-tv"
        }
      },
      "failed": false,
      "shows": [
        {
          "id": 100054,
          "poster": "https://stub.test/img/poster/Severance.svg",
          "title": "Severance",
          "year": "2022"
        },
        {
          "id": 100008,
          "poster": "https://stub.test/img/poster/Slow%20Horses.svg",
          "title": "Slow Horses",
          "year": "2022"
        },
        {
          "id": 100053,
          "poster": "https://stub.test/img/poster/Silo.svg",
          "title": "Silo",
          "year": "2023"
        },
        {
          "id": 100055,
          "poster": "https://stub.test/img/poster/Pluribus.svg",
          "title": "Pluribus",
          "year": "2025"
        },
        {
          "id": 100067,
          "poster": "https://stub.test/img/poster/Shrinking.svg",
          "title": "Shrinking",
          "year": "2023"
        },
        {
          "id": 100052,
          "poster": "https://stub.test/img/poster/For%20All%20Mankind.svg",
          "title": "For All Mankind",
          "year": "2019"
        },
        {
          "id": 100088,
          "poster": "https://stub.test/img/poster/The%20Morning%20Show.svg",
          "title": "The Morning Show",
          "year": "2019"
        },
        {
          "id": 100066,
          "poster": "https://stub.test/img/poster/The%20Studio.svg",
          "title": "The Studio",
          "year": "2025"
        },
        {
          "id": 100021,
          "poster": "https://stub.test/img/poster/Bad%20Sisters.svg",
          "title": "Bad Sisters",
          "year": "2022"
        }
      ],
      "subtitle": "",
      "tiles": [],
      "id": "essentials",
      "kind": "essentials",
      "title": "Essentials"
    },
    {
      "cards": [],
      "essentials": null,
      "failed": false,
      "shows": [
        {
          "id": 1396,
          "poster": "https://stub.test/img/poster/Breaking%20Bad.svg",
          "title": "Breaking Bad",
          "year": ""
        },
        {
          "id": 100099,
          "poster": "https://stub.test/img/poster/Frieren%3A%20Beyond%20Journey%E2%80%99s%20End.svg",
          "title": "Frieren: Beyond Journey’s End",
          "year": ""
        },
        {
          "id": 100001,
          "poster": "https://stub.test/img/poster/Better%20Call%20Saul.svg",
          "title": "Better Call Saul",
          "year": ""
        },
        {
          "id": 100005,
          "poster": "https://stub.test/img/poster/Monster.svg",
          "title": "Monster",
          "year": ""
        },
        {
          "id": 100071,
          "poster": "https://stub.test/img/poster/Reply%201988.svg",
          "title": "Reply 1988",
          "year": ""
        },
        {
          "id": 100096,
          "poster": "https://stub.test/img/poster/Attack%20on%20Titan.svg",
          "title": "Attack on Titan",
          "year": ""
        },
        {
          "id": 100098,
          "poster": "https://stub.test/img/poster/Fullmetal%20Alchemist%3A%20Brotherhood.svg",
          "title": "Fullmetal Alchemist: Brotherhood",
          "year": ""
        },
        {
          "id": 100102,
          "poster": "https://stub.test/img/poster/One%20Piece.svg",
          "title": "One Piece",
          "year": ""
        },
        {
          "id": 100112,
          "poster": "https://stub.test/img/poster/The%20Pitt.svg",
          "title": "The Pitt",
          "year": ""
        },
        {
          "id": 100002,
          "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
          "title": "The Sopranos",
          "year": ""
        },
        {
          "id": 100003,
          "poster": "https://stub.test/img/poster/The%20Wire.svg",
          "title": "The Wire",
          "year": ""
        },
        {
          "id": 100031,
          "poster": "https://stub.test/img/poster/Chernobyl.svg",
          "title": "Chernobyl",
          "year": ""
        },
        {
          "id": 100037,
          "poster": "https://stub.test/img/poster/Stranger%20Things.svg",
          "title": "Stranger Things",
          "year": ""
        },
        {
          "id": 100070,
          "poster": "https://stub.test/img/poster/Crash%20Landing%20on%20You.svg",
          "title": "Crash Landing on You",
          "year": ""
        },
        {
          "id": 100074,
          "poster": "https://stub.test/img/poster/The%20Glory.svg",
          "title": "The Glory",
          "year": ""
        },
        {
          "id": 100100,
          "poster": "https://stub.test/img/poster/Death%20Note.svg",
          "title": "Death Note",
          "year": ""
        },
        {
          "id": 100101,
          "poster": "https://stub.test/img/poster/Cowboy%20Bebop.svg",
          "title": "Cowboy Bebop",
          "year": ""
        },
        {
          "id": 100106,
          "poster": "https://stub.test/img/poster/Mushi-Shi.svg",
          "title": "Mushi-Shi",
          "year": ""
        },
        {
          "id": 100116,
          "poster": "https://stub.test/img/poster/The%20Office.svg",
          "title": "The Office",
          "year": ""
        },
        {
          "id": 100004,
          "poster": "https://stub.test/img/poster/Peaky%20Blinders.svg",
          "title": "Peaky Blinders",
          "year": ""
        }
      ],
      "subtitle": "Our curated list, in order",
      "tiles": [],
      "id": "all-time-favourites",
      "kind": "favourites",
      "title": "All-time favourites"
    },
    {
      "cards": [
        {
          "from": "Pluribus",
          "kicker": "No. 1 this week",
          "kindLabel": "Theme",
          "open": "Dystopia · 146 series",
          "shows": [
            {
              "id": 100045,
              "poster": "https://stub.test/img/poster/Black%20Mirror.svg",
              "title": "Black Mirror",
              "year": "2011"
            },
            {
              "id": 100091,
              "poster": "https://stub.test/img/poster/Devs.svg",
              "title": "Devs",
              "year": "2020"
            },
            {
              "id": 100050,
              "poster": "https://stub.test/img/poster/12%20Monkeys.svg",
              "title": "12 Monkeys",
              "year": "2015"
            }
          ],
          "target": {
            "kind": "theme",
            "slug": "dystopia"
          },
          "to": "Dystopia",
          "why": "Also tagged dystopia, like Pluribus."
        },
        {
          "from": "Dept. Q",
          "kicker": "No. 4 this week",
          "kindLabel": "Theme",
          "open": "Detectives · 1,940 series",
          "shows": [
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": "2012"
            },
            {
              "id": 100020,
              "poster": "https://stub.test/img/poster/Life%20on%20Mars.svg",
              "title": "Life on Mars",
              "year": "2006"
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": "2004"
            }
          ],
          "target": {
            "kind": "theme",
            "slug": "detectives"
          },
          "to": "Detectives",
          "why": "Also tagged detective, like Dept. Q."
        },
        {
          "from": "Adolescence",
          "kicker": "No. 6 this week",
          "kindLabel": "Creator",
          "open": "Stephen Graham · 31 series",
          "shows": [
            {
              "id": 100018,
              "poster": "https://stub.test/img/poster/A%20Thousand%20Blows.svg",
              "title": "A Thousand Blows",
              "year": "2028"
            },
            {
              "id": 100004,
              "poster": "https://stub.test/img/poster/Peaky%20Blinders.svg",
              "title": "Peaky Blinders",
              "year": "2013"
            },
            {
              "id": 100012,
              "poster": "https://stub.test/img/poster/MobLand.svg",
              "title": "MobLand",
              "year": "2028"
            }
          ],
          "target": null,
          "to": "Stephen Graham",
          "why": "More from Stephen Graham, who created it."
        }
      ],
      "essentials": null,
      "failed": false,
      "shows": [],
      "subtitle": "Keep exploring: rabbit holes from this week’s trending series.",
      "tiles": [],
      "id": "go-deeper",
      "kind": "go-deeper",
      "title": "Go deeper"
    },
    {
      "cards": [],
      "essentials": null,
      "failed": false,
      "shows": [],
      "subtitle": "The wider the tile, the more series.",
      "tiles": [
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "20,000+ series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Drama",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "drama"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "10,927 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Crime",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "crime"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "20,000+ series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Comedy",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "comedy"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "6,100 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Mystery",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "mystery"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "9,625 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Sci-Fi & Fantasy",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "sci-fi-fantasy"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "9,900 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Action & Adventure",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "action-adventure"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "1,600 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "War & Politics",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "war-politics"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "20,000+ series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Documentary",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "documentary"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "18,200 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Animation",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "animation"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "7,700 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Family",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "family"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "420 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Western",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "western"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "14,700 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Reality",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "reality"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "342 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Horror",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "horror"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "416 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Thriller",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "thriller"
          },
          "wordmark": null
        },
        {
          "focus": {
            "x": 0.5,
            "y": 0.5
          },
          "image": "",
          "line": "379 series",
          "lineIcon": "season",
          "look": "calm",
          "name": "Romance",
          "posters": [],
          "target": {
            "kind": "genre",
            "slug": "romance"
          },
          "wordmark": null
        }
      ],
      "id": "genre",
      "kind": "genre",
      "title": "Genre"
    }
  ],
  "subtitle": "Six ways into every series, and our all-time favourites. Every tile opens its own page.",
  "title": "Discover"
}
"""#

    /// A kind's landing, whatever the slug.
    static func landing(_ kind: String) -> String? {
        switch kind {
        case "country": landingCountry
        case "decade": landingDecade
        case "duration": landingDuration
        case "genre": landingGenre
        case "language": landingLanguage
        case "network": landingNetwork
        case "theme": landingTheme
        default: nil
        }
    }

    /// A kind's index.
    static func index(_ kind: String) -> String? {
        switch kind {
        case "country": indexCountry
        case "decade": indexDecade
        case "language": indexLanguage
        case "network": indexNetwork
        default: nil
        }
    }

    /// The slug each kind's fixture is for.
    static func slug(_ kind: LandingKind) -> String {
        switch kind {
        case .country: "gb"
        case .decade: "2010s"
        case .duration: "under-6-hours"
        case .genre: "crime"
        case .language: "ja"
        case .network: "hbo"
        case .theme: "dystopia"
        default: ""
        }
    }

    private static let landingCountry = #"""
{
  "end": {
    "line": "Try another country next.",
    "title": "That’s the United Kingdom"
  },
  "ground": "#222211",
  "hero": {
    "chips": [],
    "chipsHeading": "",
    "crumb": "Countries",
    "crumbTarget": {
      "kind": "country",
      "slug": null
    },
    "facts": [],
    "line": "",
    "logo": null,
    "meta": [
      {
        "icon": "globe",
        "text": "GB"
      },
      {
        "icon": "season",
        "text": "7,240 series"
      },
      {
        "icon": "language",
        "text": "Mostly in English"
      }
    ],
    "spotlight": null,
    "title": "United Kingdom"
  },
  "kind": "country",
  "sections": [
    {
      "failed": false,
      "icon": null,
      "id": "country-start",
      "kind": "start",
      "picks": [
        {
          "kicker": "Everyone’s favourite",
          "meta": [
            {
              "icon": "calendar",
              "text": "2013"
            },
            {
              "icon": "variantTv",
              "text": "BBC Two"
            },
            {
              "icon": "clock",
              "text": "34h 48m"
            }
          ],
          "show": {
            "id": 100004,
            "poster": "https://stub.test/img/poster/Peaky%20Blinders.svg",
            "title": "Peaky Blinders",
            "year": "2013"
          }
        },
        {
          "kicker": "One weekend",
          "meta": [
            {
              "icon": "calendar",
              "text": "2016"
            },
            {
              "icon": "variantTv",
              "text": "BBC Three"
            },
            {
              "icon": "clock",
              "text": "5h 24m"
            }
          ],
          "show": {
            "id": 100040,
            "poster": "https://stub.test/img/poster/Fleabag.svg",
            "title": "Fleabag",
            "year": "2016"
          }
        },
        {
          "kicker": "The long haul",
          "meta": [
            {
              "icon": "calendar",
              "text": "2011"
            },
            {
              "icon": "variantTv",
              "text": "Channel 4"
            },
            {
              "icon": "clock",
              "text": "33h"
            }
          ],
          "show": {
            "id": 100045,
            "poster": "https://stub.test/img/poster/Black%20Mirror.svg",
            "title": "Black Mirror",
            "year": "2011"
          }
        }
      ],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": "Where to start"
    },
    {
      "failed": false,
      "icon": null,
      "id": "country-made-for",
      "kind": "switch",
      "picks": [],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "Broadcaster",
      "tabs": [
        {
          "key": "bbc-one",
          "name": "BBC One",
          "shows": [
            {
              "id": 100029,
              "poster": "https://stub.test/img/poster/Sherlock.svg",
              "title": "Sherlock",
              "year": ""
            },
            {
              "id": 100042,
              "poster": "https://stub.test/img/poster/Doctor%20Who.svg",
              "title": "Doctor Who",
              "year": ""
            },
            {
              "id": 100059,
              "poster": "https://stub.test/img/poster/Luther.svg",
              "title": "Luther",
              "year": ""
            },
            {
              "id": 100009,
              "poster": "https://stub.test/img/poster/The%20Night%20Manager.svg",
              "title": "The Night Manager",
              "year": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": ""
            },
            {
              "id": 100020,
              "poster": "https://stub.test/img/poster/Life%20on%20Mars.svg",
              "title": "Life on Mars",
              "year": ""
            },
            {
              "id": 100063,
              "poster": "https://stub.test/img/poster/Shetland.svg",
              "title": "Shetland",
              "year": ""
            },
            {
              "id": 100043,
              "poster": "https://stub.test/img/poster/The%20Traitors.svg",
              "title": "The Traitors",
              "year": ""
            },
            {
              "id": 100044,
              "poster": "https://stub.test/img/poster/The%20Celebrity%20Traitors.svg",
              "title": "The Celebrity Traitors",
              "year": ""
            }
          ]
        },
        {
          "key": "itv1",
          "name": "ITV1",
          "shows": [
            {
              "id": 100068,
              "poster": "https://stub.test/img/poster/Endeavour.svg",
              "title": "Endeavour",
              "year": ""
            },
            {
              "id": 100061,
              "poster": "https://stub.test/img/poster/Prime%20Suspect.svg",
              "title": "Prime Suspect",
              "year": ""
            },
            {
              "id": 100062,
              "poster": "https://stub.test/img/poster/Cracker.svg",
              "title": "Cracker",
              "year": ""
            }
          ]
        }
      ],
      "title": "Made for"
    },
    {
      "failed": false,
      "icon": "calendar",
      "id": "country-new",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100016,
          "poster": "https://stub.test/img/poster/Adolescence.svg",
          "title": "Adolescence",
          "year": ""
        },
        {
          "id": 100041,
          "poster": "https://stub.test/img/poster/Baby%20Reindeer.svg",
          "title": "Baby Reindeer",
          "year": ""
        },
        {
          "id": 100012,
          "poster": "https://stub.test/img/poster/MobLand.svg",
          "title": "MobLand",
          "year": ""
        },
        {
          "id": 100010,
          "poster": "https://stub.test/img/poster/Dept.%20Q.svg",
          "title": "Dept. Q",
          "year": ""
        },
        {
          "id": 100026,
          "poster": "https://stub.test/img/poster/Eric.svg",
          "title": "Eric",
          "year": ""
        },
        {
          "id": 100018,
          "poster": "https://stub.test/img/poster/A%20Thousand%20Blows.svg",
          "title": "A Thousand Blows",
          "year": ""
        }
      ],
      "subtitle": "First aired in the last 3 years",
      "switchLabel": "",
      "tabs": [],
      "title": "New from the UK"
    }
  ],
  "slug": "gb"
}
"""#

    private static let landingDecade = #"""
{
  "end": {
    "line": "Try another decade next.",
    "title": "That’s the 2010s"
  },
  "ground": "#221122",
  "hero": {
    "chips": [],
    "chipsHeading": "",
    "crumb": "Decades",
    "crumbTarget": {
      "kind": "decade",
      "slug": null
    },
    "facts": [],
    "line": "",
    "logo": null,
    "meta": [
      {
        "icon": "calendar",
        "text": "2010 to 2019"
      },
      {
        "icon": "season",
        "text": "20,000+ series"
      }
    ],
    "spotlight": null,
    "title": "2010s"
  },
  "kind": "decade",
  "sections": [
    {
      "failed": false,
      "icon": "eye",
      "id": "missed",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100071,
          "poster": "https://stub.test/img/poster/Reply%201988.svg",
          "title": "Reply 1988",
          "year": ""
        },
        {
          "id": 100072,
          "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
          "title": "Guardian: The Lonely and Great God",
          "year": ""
        },
        {
          "id": 100076,
          "poster": "https://stub.test/img/poster/SKY%20Castle.svg",
          "title": "SKY Castle",
          "year": ""
        },
        {
          "id": 100079,
          "poster": "https://stub.test/img/poster/Borgen.svg",
          "title": "Borgen",
          "year": ""
        },
        {
          "id": 100007,
          "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
          "title": "Line of Duty",
          "year": ""
        },
        {
          "id": 100085,
          "poster": "https://stub.test/img/poster/Bosch.svg",
          "title": "Bosch",
          "year": ""
        },
        {
          "id": 100028,
          "poster": "https://stub.test/img/poster/The%20Bridge.svg",
          "title": "The Bridge",
          "year": ""
        },
        {
          "id": 100025,
          "poster": "https://stub.test/img/poster/Top%20Boy%20(2019).svg",
          "title": "Top Boy (2019)",
          "year": ""
        },
        {
          "id": 100068,
          "poster": "https://stub.test/img/poster/Endeavour.svg",
          "title": "Endeavour",
          "year": ""
        },
        {
          "id": 100103,
          "poster": "https://stub.test/img/poster/Midnight%20Diner%3A%20Tokyo%20Stories.svg",
          "title": "Midnight Diner: Tokyo Stories",
          "year": ""
        },
        {
          "id": 100052,
          "poster": "https://stub.test/img/poster/For%20All%20Mankind.svg",
          "title": "For All Mankind",
          "year": ""
        },
        {
          "id": 100108,
          "poster": "https://stub.test/img/poster/The%20Deuce.svg",
          "title": "The Deuce",
          "year": ""
        },
        {
          "id": 100024,
          "poster": "https://stub.test/img/poster/Top%20Boy.svg",
          "title": "Top Boy",
          "year": ""
        },
        {
          "id": 100104,
          "poster": "https://stub.test/img/poster/Hanzawa%20Naoki.svg",
          "title": "Hanzawa Naoki",
          "year": ""
        },
        {
          "id": 100060,
          "poster": "https://stub.test/img/poster/The%20Fall.svg",
          "title": "The Fall",
          "year": ""
        },
        {
          "id": 100088,
          "poster": "https://stub.test/img/poster/The%20Morning%20Show.svg",
          "title": "The Morning Show",
          "year": ""
        },
        {
          "id": 100086,
          "poster": "https://stub.test/img/poster/Sneaky%20Pete.svg",
          "title": "Sneaky Pete",
          "year": ""
        },
        {
          "id": 100015,
          "poster": "https://stub.test/img/poster/Mocro%20Maffia.svg",
          "title": "Mocro Maffia",
          "year": ""
        },
        {
          "id": 100087,
          "poster": "https://stub.test/img/poster/Billions.svg",
          "title": "Billions",
          "year": ""
        },
        {
          "id": 100057,
          "poster": "https://stub.test/img/poster/Louie.svg",
          "title": "Louie",
          "year": ""
        }
      ],
      "subtitle": "Rated as well, seen by a fraction",
      "switchLabel": "",
      "tabs": [],
      "title": "Missed by most"
    }
  ],
  "slug": "2010s"
}
"""#

    private static let landingDuration = #"""
{
  "end": {
    "line": "Try another length next.",
    "title": "That’s under 6 hours"
  },
  "ground": "#1c2223",
  "hero": {
    "chips": [],
    "chipsHeading": "",
    "crumb": "Duration",
    "crumbTarget": null,
    "facts": [],
    "line": "Miniseries under six hours in all.",
    "logo": null,
    "meta": [
      {
        "icon": "clock",
        "text": "Under 6 h"
      },
      {
        "icon": "season",
        "text": "1,104 miniseries"
      }
    ],
    "spotlight": null,
    "title": "Under 6 hours"
  },
  "kind": "duration",
  "sections": [
    {
      "failed": false,
      "icon": null,
      "id": "duration-list",
      "kind": "grid",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100031,
          "poster": "https://stub.test/img/poster/Chernobyl.svg",
          "title": "Chernobyl",
          "year": "2019"
        },
        {
          "id": 100016,
          "poster": "https://stub.test/img/poster/Adolescence.svg",
          "title": "Adolescence",
          "year": "2025"
        },
        {
          "id": 100041,
          "poster": "https://stub.test/img/poster/Baby%20Reindeer.svg",
          "title": "Baby Reindeer",
          "year": "2024"
        },
        {
          "id": 100026,
          "poster": "https://stub.test/img/poster/Eric.svg",
          "title": "Eric",
          "year": "2024"
        },
        {
          "id": 100091,
          "poster": "https://stub.test/img/poster/Devs.svg",
          "title": "Devs",
          "year": "2020"
        },
        {
          "id": 100017,
          "poster": "https://stub.test/img/poster/Black%20Rabbit.svg",
          "title": "Black Rabbit",
          "year": "2025"
        },
        {
          "id": 100011,
          "poster": "https://stub.test/img/poster/Task.svg",
          "title": "Task",
          "year": "2025"
        }
      ],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": "All series"
    }
  ],
  "slug": "under-6-hours"
}
"""#

    private static let landingGenre = #"""
{
  "end": {
    "line": "Try another genre next.",
    "title": "That’s the best of crime"
  },
  "ground": "#1f1122",
  "hero": {
    "chips": [
      {
        "label": "Detectives",
        "target": {
          "kind": "theme",
          "slug": "detectives"
        }
      },
      {
        "label": "Serial killers",
        "target": {
          "kind": "theme",
          "slug": "serial-killers"
        }
      },
      {
        "label": "Organised crime",
        "target": {
          "kind": "theme",
          "slug": "organised-crime"
        }
      },
      {
        "label": "Police",
        "target": {
          "kind": "theme",
          "slug": "police"
        }
      },
      {
        "label": "Murder mysteries",
        "target": {
          "kind": "theme",
          "slug": "murder-mysteries"
        }
      },
      {
        "label": "True crime",
        "target": {
          "kind": "theme",
          "slug": "true-crime"
        }
      }
    ],
    "chipsHeading": "",
    "crumb": "Genres",
    "crumbTarget": null,
    "facts": [
      {
        "caption": "series on TMDB",
        "value": "10,927"
      },
      {
        "caption": "are also Drama",
        "value": "71%"
      },
      {
        "caption": "started in the 2010s",
        "value": "3,180"
      },
      {
        "caption": "new in the last year",
        "value": "1,040"
      }
    ],
    "line": "Detectives, gangsters, heists and the people who chase them.",
    "logo": null,
    "meta": [
      {
        "icon": "season",
        "text": "10,927 series"
      },
      {
        "icon": "tag",
        "text": "With Drama, Mystery"
      }
    ],
    "spotlight": null,
    "title": "Crime"
  },
  "kind": "genre",
  "sections": [
    {
      "failed": false,
      "icon": "trending",
      "id": "trending",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100027,
          "poster": "https://stub.test/img/poster/Money%20Heist.svg",
          "title": "Money Heist",
          "year": ""
        },
        {
          "id": 1396,
          "poster": "https://stub.test/img/poster/Breaking%20Bad.svg",
          "title": "Breaking Bad",
          "year": ""
        },
        {
          "id": 100004,
          "poster": "https://stub.test/img/poster/Peaky%20Blinders.svg",
          "title": "Peaky Blinders",
          "year": ""
        },
        {
          "id": 100029,
          "poster": "https://stub.test/img/poster/Sherlock.svg",
          "title": "Sherlock",
          "year": ""
        },
        {
          "id": 100023,
          "poster": "https://stub.test/img/poster/Dark.svg",
          "title": "Dark",
          "year": ""
        }
      ],
      "subtitle": "This week on TMDB",
      "switchLabel": "",
      "tabs": [],
      "title": "Trending in Crime"
    },
    {
      "failed": false,
      "icon": null,
      "id": "start",
      "kind": "start",
      "picks": [
        {
          "kicker": "A night",
          "meta": [
            {
              "icon": "calendar",
              "text": "2025"
            },
            {
              "icon": "season",
              "text": "4 episodes"
            },
            {
              "icon": "clock",
              "text": "4h"
            }
          ],
          "show": {
            "id": 100016,
            "poster": "https://stub.test/img/poster/Adolescence.svg",
            "title": "Adolescence",
            "year": "2025"
          }
        },
        {
          "kicker": "A weekend",
          "meta": [
            {
              "icon": "calendar",
              "text": "2014"
            },
            {
              "icon": "season",
              "text": "10 episodes"
            },
            {
              "icon": "clock",
              "text": "8h 50m"
            }
          ],
          "show": {
            "id": 100115,
            "poster": "https://stub.test/img/poster/Fargo.svg",
            "title": "Fargo",
            "year": "2014"
          }
        },
        {
          "kicker": "The long haul",
          "meta": [
            {
              "icon": "calendar",
              "text": "2015"
            },
            {
              "icon": "season",
              "text": "63 episodes"
            },
            {
              "icon": "clock",
              "text": "48h 18m"
            }
          ],
          "show": {
            "id": 100001,
            "poster": "https://stub.test/img/poster/Better%20Call%20Saul.svg",
            "title": "Better Call Saul",
            "year": "2015"
          }
        }
      ],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": "Where to start"
    },
    {
      "failed": false,
      "icon": null,
      "id": "kind",
      "kind": "switch",
      "picks": [],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "Kind of crime",
      "tabs": [
        {
          "key": "detectives",
          "name": "Detectives",
          "shows": [
            {
              "id": 100058,
              "poster": "https://stub.test/img/poster/True%20Detective.svg",
              "title": "True Detective",
              "year": ""
            },
            {
              "id": 100064,
              "poster": "https://stub.test/img/poster/Brooklyn%20Nine-Nine.svg",
              "title": "Brooklyn Nine-Nine",
              "year": ""
            },
            {
              "id": 100059,
              "poster": "https://stub.test/img/poster/Luther.svg",
              "title": "Luther",
              "year": ""
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": ""
            },
            {
              "id": 100010,
              "poster": "https://stub.test/img/poster/Dept.%20Q.svg",
              "title": "Dept. Q",
              "year": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": ""
            },
            {
              "id": 100068,
              "poster": "https://stub.test/img/poster/Endeavour.svg",
              "title": "Endeavour",
              "year": ""
            },
            {
              "id": 100061,
              "poster": "https://stub.test/img/poster/Prime%20Suspect.svg",
              "title": "Prime Suspect",
              "year": ""
            },
            {
              "id": 100063,
              "poster": "https://stub.test/img/poster/Shetland.svg",
              "title": "Shetland",
              "year": ""
            },
            {
              "id": 100062,
              "poster": "https://stub.test/img/poster/Cracker.svg",
              "title": "Cracker",
              "year": ""
            }
          ]
        },
        {
          "key": "serial-killers",
          "name": "Serial killers",
          "shows": [
            {
              "id": 100100,
              "poster": "https://stub.test/img/poster/Death%20Note.svg",
              "title": "Death Note",
              "year": ""
            },
            {
              "id": 100058,
              "poster": "https://stub.test/img/poster/True%20Detective.svg",
              "title": "True Detective",
              "year": ""
            },
            {
              "id": 100059,
              "poster": "https://stub.test/img/poster/Luther.svg",
              "title": "Luther",
              "year": ""
            },
            {
              "id": 100060,
              "poster": "https://stub.test/img/poster/The%20Fall.svg",
              "title": "The Fall",
              "year": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": ""
            },
            {
              "id": 100062,
              "poster": "https://stub.test/img/poster/Cracker.svg",
              "title": "Cracker",
              "year": ""
            }
          ]
        },
        {
          "key": "organised-crime",
          "name": "Organised crime",
          "shows": [
            {
              "id": 100039,
              "poster": "https://stub.test/img/poster/Narcos.svg",
              "title": "Narcos",
              "year": ""
            },
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": ""
            },
            {
              "id": 100012,
              "poster": "https://stub.test/img/poster/MobLand.svg",
              "title": "MobLand",
              "year": ""
            },
            {
              "id": 100018,
              "poster": "https://stub.test/img/poster/A%20Thousand%20Blows.svg",
              "title": "A Thousand Blows",
              "year": ""
            },
            {
              "id": 100015,
              "poster": "https://stub.test/img/poster/Mocro%20Maffia.svg",
              "title": "Mocro Maffia",
              "year": ""
            }
          ]
        },
        {
          "key": "police",
          "name": "Police",
          "shows": [
            {
              "id": 100100,
              "poster": "https://stub.test/img/poster/Death%20Note.svg",
              "title": "Death Note",
              "year": ""
            },
            {
              "id": 100064,
              "poster": "https://stub.test/img/poster/Brooklyn%20Nine-Nine.svg",
              "title": "Brooklyn Nine-Nine",
              "year": ""
            },
            {
              "id": 100083,
              "poster": "https://stub.test/img/poster/Reacher.svg",
              "title": "Reacher",
              "year": ""
            },
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": ""
            },
            {
              "id": 100006,
              "poster": "https://stub.test/img/poster/The%20Rookie.svg",
              "title": "The Rookie",
              "year": ""
            },
            {
              "id": 100019,
              "poster": "https://stub.test/img/poster/The%20Penguin.svg",
              "title": "The Penguin",
              "year": ""
            },
            {
              "id": 100030,
              "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
              "title": "Mare of Easttown",
              "year": ""
            },
            {
              "id": 100014,
              "poster": "https://stub.test/img/poster/Barry.svg",
              "title": "Barry",
              "year": ""
            },
            {
              "id": 100060,
              "poster": "https://stub.test/img/poster/The%20Fall.svg",
              "title": "The Fall",
              "year": ""
            },
            {
              "id": 100085,
              "poster": "https://stub.test/img/poster/Bosch.svg",
              "title": "Bosch",
              "year": ""
            },
            {
              "id": 100028,
              "poster": "https://stub.test/img/poster/The%20Bridge.svg",
              "title": "The Bridge",
              "year": ""
            },
            {
              "id": 100032,
              "poster": "https://stub.test/img/poster/Deadwood.svg",
              "title": "Deadwood",
              "year": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": ""
            },
            {
              "id": 100011,
              "poster": "https://stub.test/img/poster/Task.svg",
              "title": "Task",
              "year": ""
            },
            {
              "id": 100025,
              "poster": "https://stub.test/img/poster/Top%20Boy%20(2019).svg",
              "title": "Top Boy (2019)",
              "year": ""
            },
            {
              "id": 100080,
              "poster": "https://stub.test/img/poster/The%20Killing.svg",
              "title": "The Killing",
              "year": ""
            },
            {
              "id": 100061,
              "poster": "https://stub.test/img/poster/Prime%20Suspect.svg",
              "title": "Prime Suspect",
              "year": ""
            }
          ]
        }
      ],
      "title": "Crime by kind"
    },
    {
      "failed": false,
      "icon": "star",
      "id": "best",
      "kind": "ranked",
      "picks": [],
      "ranked": [
        {
          "id": 1396,
          "network": "AMC",
          "rank": 1,
          "title": "Breaking Bad",
          "year": "2008"
        },
        {
          "id": 100001,
          "network": "AMC",
          "rank": 2,
          "title": "Better Call Saul",
          "year": "2015"
        },
        {
          "id": 100100,
          "network": "Nippon TV",
          "rank": 3,
          "title": "Death Note",
          "year": "2006"
        },
        {
          "id": 100002,
          "network": "HBO",
          "rank": 4,
          "title": "The Sopranos",
          "year": "1999"
        },
        {
          "id": 100003,
          "network": "HBO",
          "rank": 5,
          "title": "The Wire",
          "year": "2002"
        },
        {
          "id": 100004,
          "network": "BBC Two",
          "rank": 6,
          "title": "Peaky Blinders",
          "year": "2013"
        },
        {
          "id": 100029,
          "network": "BBC One",
          "rank": 7,
          "title": "Sherlock",
          "year": "2010"
        },
        {
          "id": 100006,
          "network": "ABC",
          "rank": 8,
          "title": "The Rookie",
          "year": "2018"
        },
        {
          "id": 100019,
          "network": "HBO",
          "rank": 9,
          "title": "The Penguin",
          "year": "2024"
        },
        {
          "id": 100065,
          "network": "Hulu",
          "rank": 10,
          "title": "Only Murders in the Building",
          "year": "2021"
        },
        {
          "id": 100023,
          "network": "Netflix",
          "rank": 11,
          "title": "Dark",
          "year": "2017"
        },
        {
          "id": 100058,
          "network": "HBO",
          "rank": 12,
          "title": "True Detective",
          "year": "2014"
        },
        {
          "id": 100115,
          "network": "FX",
          "rank": 13,
          "title": "Fargo",
          "year": "2014"
        },
        {
          "id": 100027,
          "network": "Antena 3",
          "rank": 14,
          "title": "Money Heist",
          "year": "2017"
        },
        {
          "id": 100064,
          "network": "NBC",
          "rank": 15,
          "title": "Brooklyn Nine-Nine",
          "year": "2013"
        },
        {
          "id": 100039,
          "network": "Netflix",
          "rank": 16,
          "title": "Narcos",
          "year": "2015"
        },
        {
          "id": 100083,
          "network": "Prime Video",
          "rank": 17,
          "title": "Reacher",
          "year": "2022"
        },
        {
          "id": 100030,
          "network": "HBO",
          "rank": 18,
          "title": "Mare of Easttown",
          "year": "2021"
        },
        {
          "id": 100059,
          "network": "BBC One",
          "rank": 19,
          "title": "Luther",
          "year": "2010"
        },
        {
          "id": 100016,
          "network": "Netflix",
          "rank": 20,
          "title": "Adolescence",
          "year": "2025"
        },
        {
          "id": 100014,
          "network": "HBO",
          "rank": 21,
          "title": "Barry",
          "year": "2018"
        },
        {
          "id": 100089,
          "network": "Disney+",
          "rank": 22,
          "title": "Daredevil: Born Again",
          "year": "2025"
        }
      ],
      "shows": [],
      "subtitle": "Highest rated on TMDB, 1,000+ votes",
      "switchLabel": "",
      "tabs": [],
      "title": "The 22 best crime series"
    }
  ],
  "slug": "crime"
}
"""#

    private static let landingLanguage = #"""
{
  "end": {
    "line": "Try another language next.",
    "title": "That’s Japanese"
  },
  "ground": "#211122",
  "hero": {
    "chips": [],
    "chipsHeading": "",
    "crumb": "Languages",
    "crumbTarget": {
      "kind": "language",
      "slug": null
    },
    "facts": [],
    "line": "",
    "logo": null,
    "meta": [
      {
        "icon": "language",
        "text": "Japanese"
      },
      {
        "icon": "season",
        "text": "16,900 series"
      }
    ],
    "spotlight": null,
    "title": "日本語"
  },
  "kind": "language",
  "sections": [
    {
      "failed": false,
      "icon": "user",
      "id": "start",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100096,
          "poster": "https://stub.test/img/poster/Attack%20on%20Titan.svg",
          "title": "Attack on Titan",
          "year": ""
        },
        {
          "id": 100102,
          "poster": "https://stub.test/img/poster/One%20Piece.svg",
          "title": "One Piece",
          "year": ""
        },
        {
          "id": 100100,
          "poster": "https://stub.test/img/poster/Death%20Note.svg",
          "title": "Death Note",
          "year": ""
        },
        {
          "id": 100097,
          "poster": "https://stub.test/img/poster/Alice%20in%20Borderland.svg",
          "title": "Alice in Borderland",
          "year": ""
        },
        {
          "id": 100098,
          "poster": "https://stub.test/img/poster/Fullmetal%20Alchemist%3A%20Brotherhood.svg",
          "title": "Fullmetal Alchemist: Brotherhood",
          "year": ""
        }
      ],
      "subtitle": "Most rated",
      "switchLabel": "",
      "tabs": [],
      "title": "Start here"
    }
  ],
  "slug": "ja"
}
"""#

    private static let landingNetwork = #"""
{
  "end": {
    "line": "Try another network next.",
    "title": "That’s HBO"
  },
  "ground": "#0e0e10",
  "hero": {
    "chips": [],
    "chipsHeading": "",
    "crumb": "Networks",
    "crumbTarget": {
      "kind": "network",
      "slug": null
    },
    "facts": [],
    "line": "Prestige drama since The Sopranos.",
    "logo": {
      "ratio": 4,
      "silhouette": true,
      "src": "https://stub.test/img/logo/HBO.svg"
    },
    "meta": [
      {
        "icon": "globe",
        "text": "United States"
      },
      {
        "icon": "season",
        "text": "381 series"
      },
      {
        "icon": "calendar",
        "text": "Since 1972"
      }
    ],
    "spotlight": {
      "backdrop": "https://stub.test/img/backdrop/The%20Last%20of%20Us.svg",
      "id": 100107,
      "kicker": "Returning Apr 12, 2027",
      "logo": "https://stub.test/img/logo/The%20Last%20of%20Us.svg",
      "logoRatio": null,
      "meta": [
        {
          "icon": "calendar",
          "text": "2023"
        },
        {
          "icon": "season",
          "text": "2 seasons"
        },
        {
          "icon": "tag",
          "text": "Drama"
        }
      ],
      "reason": "The Last of Us: a stub description of the show.",
      "title": "The Last of Us"
    },
    "title": "HBO"
  },
  "kind": "network",
  "sections": [
    {
      "failed": false,
      "icon": null,
      "id": "network-best",
      "kind": "switch",
      "picks": [],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "By decade",
      "tabs": [
        {
          "key": "before-2010",
          "name": "Before 2010",
          "shows": [
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": ""
            },
            {
              "id": 100003,
              "poster": "https://stub.test/img/poster/The%20Wire.svg",
              "title": "The Wire",
              "year": ""
            },
            {
              "id": 100034,
              "poster": "https://stub.test/img/poster/Six%20Feet%20Under.svg",
              "title": "Six Feet Under",
              "year": ""
            },
            {
              "id": 100032,
              "poster": "https://stub.test/img/poster/Deadwood.svg",
              "title": "Deadwood",
              "year": ""
            },
            {
              "id": 100109,
              "poster": "https://stub.test/img/poster/True%20Blood.svg",
              "title": "True Blood",
              "year": ""
            }
          ]
        },
        {
          "key": "2010s",
          "name": "2010s",
          "shows": [
            {
              "id": 100031,
              "poster": "https://stub.test/img/poster/Chernobyl.svg",
              "title": "Chernobyl",
              "year": ""
            },
            {
              "id": 100033,
              "poster": "https://stub.test/img/poster/Game%20of%20Thrones.svg",
              "title": "Game of Thrones",
              "year": ""
            },
            {
              "id": 100035,
              "poster": "https://stub.test/img/poster/Succession.svg",
              "title": "Succession",
              "year": ""
            },
            {
              "id": 100058,
              "poster": "https://stub.test/img/poster/True%20Detective.svg",
              "title": "True Detective",
              "year": ""
            },
            {
              "id": 100014,
              "poster": "https://stub.test/img/poster/Barry.svg",
              "title": "Barry",
              "year": ""
            },
            {
              "id": 100108,
              "poster": "https://stub.test/img/poster/The%20Deuce.svg",
              "title": "The Deuce",
              "year": ""
            },
            {
              "id": 100111,
              "poster": "https://stub.test/img/poster/Treme.svg",
              "title": "Treme",
              "year": ""
            },
            {
              "id": 100110,
              "poster": "https://stub.test/img/poster/Enlightened.svg",
              "title": "Enlightened",
              "year": ""
            }
          ]
        },
        {
          "key": "2020s",
          "name": "2020s",
          "shows": [
            {
              "id": 100112,
              "poster": "https://stub.test/img/poster/The%20Pitt.svg",
              "title": "The Pitt",
              "year": ""
            },
            {
              "id": 100019,
              "poster": "https://stub.test/img/poster/The%20Penguin.svg",
              "title": "The Penguin",
              "year": ""
            },
            {
              "id": 100030,
              "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
              "title": "Mare of Easttown",
              "year": ""
            },
            {
              "id": 100011,
              "poster": "https://stub.test/img/poster/Task.svg",
              "title": "Task",
              "year": ""
            },
            {
              "id": 100036,
              "poster": "https://stub.test/img/poster/The%20White%20Lotus.svg",
              "title": "The White Lotus",
              "year": ""
            }
          ]
        }
      ],
      "title": "The best of HBO"
    },
    {
      "failed": false,
      "icon": null,
      "id": "network-running",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100019,
          "poster": "https://stub.test/img/poster/The%20Penguin.svg",
          "title": "The Penguin",
          "year": ""
        },
        {
          "id": 100112,
          "poster": "https://stub.test/img/poster/The%20Pitt.svg",
          "title": "The Pitt",
          "year": ""
        },
        {
          "id": 100011,
          "poster": "https://stub.test/img/poster/Task.svg",
          "title": "Task",
          "year": ""
        }
      ],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": "Still running"
    },
    {
      "failed": false,
      "icon": "variantFilmStrip",
      "id": "network-originals",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100035,
          "poster": "https://stub.test/img/poster/Succession.svg",
          "title": "Succession",
          "year": ""
        },
        {
          "id": 100014,
          "poster": "https://stub.test/img/poster/Barry.svg",
          "title": "Barry",
          "year": ""
        },
        {
          "id": 100031,
          "poster": "https://stub.test/img/poster/Chernobyl.svg",
          "title": "Chernobyl",
          "year": ""
        },
        {
          "id": 100030,
          "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
          "title": "Mare of Easttown",
          "year": ""
        },
        {
          "id": 100036,
          "poster": "https://stub.test/img/poster/The%20White%20Lotus.svg",
          "title": "The White Lotus",
          "year": ""
        },
        {
          "id": 100108,
          "poster": "https://stub.test/img/poster/The%20Deuce.svg",
          "title": "The Deuce",
          "year": ""
        },
        {
          "id": 100111,
          "poster": "https://stub.test/img/poster/Treme.svg",
          "title": "Treme",
          "year": ""
        },
        {
          "id": 100110,
          "poster": "https://stub.test/img/poster/Enlightened.svg",
          "title": "Enlightened",
          "year": ""
        },
        {
          "id": 100058,
          "poster": "https://stub.test/img/poster/True%20Detective.svg",
          "title": "True Detective",
          "year": ""
        }
      ],
      "subtitle": "First aired on HBO: about 340 of its 381 series",
      "switchLabel": "",
      "tabs": [],
      "title": "HBO originals"
    }
  ],
  "slug": "hbo"
}
"""#

    private static let landingTheme = #"""
{
  "end": {
    "line": "Follow another theme next.",
    "title": "That’s dystopia"
  },
  "ground": "#221211",
  "hero": {
    "chips": [
      {
        "label": "Post-apocalyptic",
        "target": {
          "kind": "theme",
          "slug": "post-apocalyptic"
        }
      },
      {
        "label": "Survival",
        "target": {
          "kind": "theme",
          "slug": "survival"
        }
      },
      {
        "label": "Robots and AI",
        "target": {
          "kind": "theme",
          "slug": "robots-and-ai"
        }
      },
      {
        "label": "Politics",
        "target": {
          "kind": "theme",
          "slug": "politics"
        }
      },
      {
        "label": "Alternate realities",
        "target": {
          "kind": "theme",
          "slug": "alternate-realities"
        }
      },
      {
        "label": "Conspiracy",
        "target": {
          "kind": "theme",
          "slug": "conspiracy"
        }
      }
    ],
    "chipsHeading": "Often tagged with",
    "crumb": "Themes",
    "crumbTarget": null,
    "facts": [],
    "line": "",
    "logo": null,
    "meta": [
      {
        "icon": "tag",
        "text": "Theme"
      },
      {
        "icon": "season",
        "text": "146 series"
      },
      {
        "icon": "variantFilmStrip",
        "text": "Mostly Sci-Fi & Fantasy, Drama"
      }
    ],
    "spotlight": {
      "backdrop": "https://stub.test/img/backdrop/Black%20Mirror.svg",
      "id": 100045,
      "kicker": "Start here",
      "logo": "https://stub.test/img/logo/Black%20Mirror.svg",
      "logoRatio": null,
      "meta": [
        {
          "icon": "calendar",
          "text": "2011"
        },
        {
          "icon": "season",
          "text": "7 seasons"
        },
        {
          "icon": "tag",
          "text": "Sci-Fi & Fantasy"
        }
      ],
      "reason": "An anthology: every episode stands alone, so any one is a way in.",
      "title": "Black Mirror"
    },
    "title": "Dystopia"
  },
  "kind": "theme",
  "sections": [
    {
      "failed": false,
      "icon": null,
      "id": "start",
      "kind": "start",
      "picks": [
        {
          "kicker": "A night",
          "meta": [
            {
              "icon": "calendar",
              "text": "2022"
            },
            {
              "icon": "season",
              "text": "10 episodes"
            },
            {
              "icon": "clock",
              "text": "4h 10m"
            }
          ],
          "show": {
            "id": 100056,
            "poster": "https://stub.test/img/poster/Cyberpunk%3A%20Edgerunners.svg",
            "title": "Cyberpunk: Edgerunners",
            "year": "2022"
          }
        },
        {
          "kicker": "A weekend",
          "meta": [
            {
              "icon": "calendar",
              "text": "2017"
            },
            {
              "icon": "season",
              "text": "10 episodes"
            },
            {
              "icon": "clock",
              "text": "8h 40m"
            }
          ],
          "show": {
            "id": 100046,
            "poster": "https://stub.test/img/poster/Electric%20Dreams.svg",
            "title": "Electric Dreams",
            "year": "2017"
          }
        },
        {
          "kicker": "The long haul",
          "meta": [
            {
              "icon": "calendar",
              "text": "2017"
            },
            {
              "icon": "season",
              "text": "66 episodes"
            },
            {
              "icon": "clock",
              "text": "60h 30m"
            }
          ],
          "show": {
            "id": 100093,
            "poster": "https://stub.test/img/poster/The%20Handmaid's%20Tale.svg",
            "title": "The Handmaid's Tale",
            "year": "2017"
          }
        }
      ],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": "Where to start"
    },
    {
      "failed": false,
      "icon": "star",
      "id": "best",
      "kind": "row",
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100096,
          "poster": "https://stub.test/img/poster/Attack%20on%20Titan.svg",
          "title": "Attack on Titan",
          "year": ""
        },
        {
          "id": 100053,
          "poster": "https://stub.test/img/poster/Silo.svg",
          "title": "Silo",
          "year": ""
        },
        {
          "id": 100055,
          "poster": "https://stub.test/img/poster/Pluribus.svg",
          "title": "Pluribus",
          "year": ""
        },
        {
          "id": 100052,
          "poster": "https://stub.test/img/poster/For%20All%20Mankind.svg",
          "title": "For All Mankind",
          "year": ""
        },
        {
          "id": 100097,
          "poster": "https://stub.test/img/poster/Alice%20in%20Borderland.svg",
          "title": "Alice in Borderland",
          "year": ""
        },
        {
          "id": 100095,
          "poster": "https://stub.test/img/poster/The%20Man%20in%20the%20High%20Castle.svg",
          "title": "The Man in the High Castle",
          "year": ""
        },
        {
          "id": 100094,
          "poster": "https://stub.test/img/poster/Snowpiercer.svg",
          "title": "Snowpiercer",
          "year": ""
        }
      ],
      "subtitle": "Highest rated, 300+ votes",
      "switchLabel": "",
      "tabs": [],
      "title": "The best dystopias"
    },
    {
      "failed": false,
      "icon": null,
      "id": "next",
      "kind": "switch",
      "picks": [],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "Shares the tag",
      "tabs": [
        {
          "key": "survival",
          "name": "Survival",
          "shows": [
            {
              "id": 1396,
              "poster": "https://stub.test/img/poster/Breaking%20Bad.svg",
              "title": "Breaking Bad",
              "year": ""
            },
            {
              "id": 100001,
              "poster": "https://stub.test/img/poster/Better%20Call%20Saul.svg",
              "title": "Better Call Saul",
              "year": ""
            },
            {
              "id": 100102,
              "poster": "https://stub.test/img/poster/One%20Piece.svg",
              "title": "One Piece",
              "year": ""
            },
            {
              "id": 100112,
              "poster": "https://stub.test/img/poster/The%20Pitt.svg",
              "title": "The Pitt",
              "year": ""
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": ""
            },
            {
              "id": 100031,
              "poster": "https://stub.test/img/poster/Chernobyl.svg",
              "title": "Chernobyl",
              "year": ""
            },
            {
              "id": 100070,
              "poster": "https://stub.test/img/poster/Crash%20Landing%20on%20You.svg",
              "title": "Crash Landing on You",
              "year": ""
            },
            {
              "id": 100029,
              "poster": "https://stub.test/img/poster/Sherlock.svg",
              "title": "Sherlock",
              "year": ""
            },
            {
              "id": 100107,
              "poster": "https://stub.test/img/poster/The%20Last%20of%20Us.svg",
              "title": "The Last of Us",
              "year": ""
            },
            {
              "id": 100006,
              "poster": "https://stub.test/img/poster/The%20Rookie.svg",
              "title": "The Rookie",
              "year": ""
            },
            {
              "id": 100065,
              "poster": "https://stub.test/img/poster/Only%20Murders%20in%20the%20Building.svg",
              "title": "Only Murders in the Building",
              "year": ""
            },
            {
              "id": 100054,
              "poster": "https://stub.test/img/poster/Severance.svg",
              "title": "Severance",
              "year": ""
            },
            {
              "id": 100072,
              "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
              "title": "Guardian: The Lonely and Great God",
              "year": ""
            },
            {
              "id": 100115,
              "poster": "https://stub.test/img/poster/Fargo.svg",
              "title": "Fargo",
              "year": ""
            },
            {
              "id": 100073,
              "poster": "https://stub.test/img/poster/Kingdom.svg",
              "title": "Kingdom",
              "year": ""
            },
            {
              "id": 100027,
              "poster": "https://stub.test/img/poster/Money%20Heist.svg",
              "title": "Money Heist",
              "year": ""
            },
            {
              "id": 100084,
              "poster": "https://stub.test/img/poster/Shameless.svg",
              "title": "Shameless",
              "year": ""
            },
            {
              "id": 100034,
              "poster": "https://stub.test/img/poster/Six%20Feet%20Under.svg",
              "title": "Six Feet Under",
              "year": ""
            },
            {
              "id": 100079,
              "poster": "https://stub.test/img/poster/Borgen.svg",
              "title": "Borgen",
              "year": ""
            },
            {
              "id": 100092,
              "poster": "https://stub.test/img/poster/Loki.svg",
              "title": "Loki",
              "year": ""
            }
          ]
        },
        {
          "key": "robots-and-ai",
          "name": "Robots and AI",
          "shows": [
            {
              "id": 100099,
              "poster": "https://stub.test/img/poster/Frieren%3A%20Beyond%20Journey%E2%80%99s%20End.svg",
              "title": "Frieren: Beyond Journey’s End",
              "year": ""
            },
            {
              "id": 100071,
              "poster": "https://stub.test/img/poster/Reply%201988.svg",
              "title": "Reply 1988",
              "year": ""
            },
            {
              "id": 100116,
              "poster": "https://stub.test/img/poster/The%20Office.svg",
              "title": "The Office",
              "year": ""
            },
            {
              "id": 100003,
              "poster": "https://stub.test/img/poster/The%20Wire.svg",
              "title": "The Wire",
              "year": ""
            },
            {
              "id": 100074,
              "poster": "https://stub.test/img/poster/The%20Glory.svg",
              "title": "The Glory",
              "year": ""
            },
            {
              "id": 100077,
              "poster": "https://stub.test/img/poster/Extraordinary%20Attorney%20Woo.svg",
              "title": "Extraordinary Attorney Woo",
              "year": ""
            },
            {
              "id": 100038,
              "poster": "https://stub.test/img/poster/The%20Boys.svg",
              "title": "The Boys",
              "year": ""
            },
            {
              "id": 100023,
              "poster": "https://stub.test/img/poster/Dark.svg",
              "title": "Dark",
              "year": ""
            },
            {
              "id": 100072,
              "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
              "title": "Guardian: The Lonely and Great God",
              "year": ""
            },
            {
              "id": 100084,
              "poster": "https://stub.test/img/poster/Shameless.svg",
              "title": "Shameless",
              "year": ""
            },
            {
              "id": 100040,
              "poster": "https://stub.test/img/poster/Fleabag.svg",
              "title": "Fleabag",
              "year": ""
            },
            {
              "id": 100008,
              "poster": "https://stub.test/img/poster/Slow%20Horses.svg",
              "title": "Slow Horses",
              "year": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": ""
            },
            {
              "id": 100030,
              "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
              "title": "Mare of Easttown",
              "year": ""
            },
            {
              "id": 100047,
              "poster": "https://stub.test/img/poster/After%20Life.svg",
              "title": "After Life",
              "year": ""
            },
            {
              "id": 100012,
              "poster": "https://stub.test/img/poster/MobLand.svg",
              "title": "MobLand",
              "year": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": ""
            },
            {
              "id": 100080,
              "poster": "https://stub.test/img/poster/The%20Killing.svg",
              "title": "The Killing",
              "year": ""
            },
            {
              "id": 100051,
              "poster": "https://stub.test/img/poster/11.22.63.svg",
              "title": "11.22.63",
              "year": ""
            },
            {
              "id": 100118,
              "poster": "https://stub.test/img/poster/Archer.svg",
              "title": "Archer",
              "year": ""
            }
          ]
        },
        {
          "key": "politics",
          "name": "Politics",
          "shows": [
            {
              "id": 100035,
              "poster": "https://stub.test/img/poster/Succession.svg",
              "title": "Succession",
              "year": ""
            },
            {
              "id": 100008,
              "poster": "https://stub.test/img/poster/Slow%20Horses.svg",
              "title": "Slow Horses",
              "year": ""
            },
            {
              "id": 100079,
              "poster": "https://stub.test/img/poster/Borgen.svg",
              "title": "Borgen",
              "year": ""
            },
            {
              "id": 100088,
              "poster": "https://stub.test/img/poster/The%20Morning%20Show.svg",
              "title": "The Morning Show",
              "year": ""
            },
            {
              "id": 100087,
              "poster": "https://stub.test/img/poster/Billions.svg",
              "title": "Billions",
              "year": ""
            },
            {
              "id": 100009,
              "poster": "https://stub.test/img/poster/The%20Night%20Manager.svg",
              "title": "The Night Manager",
              "year": ""
            }
          ]
        },
        {
          "key": "alternate-realities",
          "name": "Alternate realities",
          "shows": [
            {
              "id": 100001,
              "poster": "https://stub.test/img/poster/Better%20Call%20Saul.svg",
              "title": "Better Call Saul",
              "year": ""
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": ""
            },
            {
              "id": 100037,
              "poster": "https://stub.test/img/poster/Stranger%20Things.svg",
              "title": "Stranger Things",
              "year": ""
            },
            {
              "id": 100100,
              "poster": "https://stub.test/img/poster/Death%20Note.svg",
              "title": "Death Note",
              "year": ""
            },
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": ""
            },
            {
              "id": 100070,
              "poster": "https://stub.test/img/poster/Crash%20Landing%20on%20You.svg",
              "title": "Crash Landing on You",
              "year": ""
            },
            {
              "id": 100019,
              "poster": "https://stub.test/img/poster/The%20Penguin.svg",
              "title": "The Penguin",
              "year": ""
            },
            {
              "id": 100117,
              "poster": "https://stub.test/img/poster/Malcolm%20in%20the%20Middle.svg",
              "title": "Malcolm in the Middle",
              "year": ""
            },
            {
              "id": 100035,
              "poster": "https://stub.test/img/poster/Succession.svg",
              "title": "Succession",
              "year": ""
            },
            {
              "id": 100072,
              "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
              "title": "Guardian: The Lonely and Great God",
              "year": ""
            },
            {
              "id": 100027,
              "poster": "https://stub.test/img/poster/Money%20Heist.svg",
              "title": "Money Heist",
              "year": ""
            },
            {
              "id": 100064,
              "poster": "https://stub.test/img/poster/Brooklyn%20Nine-Nine.svg",
              "title": "Brooklyn Nine-Nine",
              "year": ""
            },
            {
              "id": 100084,
              "poster": "https://stub.test/img/poster/Shameless.svg",
              "title": "Shameless",
              "year": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": ""
            },
            {
              "id": 100083,
              "poster": "https://stub.test/img/poster/Reacher.svg",
              "title": "Reacher",
              "year": ""
            },
            {
              "id": 100047,
              "poster": "https://stub.test/img/poster/After%20Life.svg",
              "title": "After Life",
              "year": ""
            },
            {
              "id": 100114,
              "poster": "https://stub.test/img/poster/The%20Bear.svg",
              "title": "The Bear",
              "year": ""
            },
            {
              "id": 100118,
              "poster": "https://stub.test/img/poster/Archer.svg",
              "title": "Archer",
              "year": ""
            },
            {
              "id": 100113,
              "poster": "https://stub.test/img/poster/Paradise.svg",
              "title": "Paradise",
              "year": ""
            },
            {
              "id": 100060,
              "poster": "https://stub.test/img/poster/The%20Fall.svg",
              "title": "The Fall",
              "year": ""
            }
          ]
        }
      ],
      "title": "Next door to dystopia"
    }
  ],
  "slug": "dystopia"
}
"""#

    private static let indexCountry = #"""
{
  "chips": [
    {
      "label": "Canada",
      "target": {
        "kind": "country",
        "slug": "ca"
      }
    },
    {
      "label": "Denmark",
      "target": {
        "kind": "country",
        "slug": "dk"
      }
    },
    {
      "label": "France",
      "target": {
        "kind": "country",
        "slug": "fr"
      }
    },
    {
      "label": "Germany",
      "target": {
        "kind": "country",
        "slug": "de"
      }
    },
    {
      "label": "Ireland",
      "target": {
        "kind": "country",
        "slug": "ie"
      }
    },
    {
      "label": "Japan",
      "target": {
        "kind": "country",
        "slug": "jp"
      }
    },
    {
      "label": "Netherlands",
      "target": {
        "kind": "country",
        "slug": "nl"
      }
    },
    {
      "label": "South Korea",
      "target": {
        "kind": "country",
        "slug": "kr"
      }
    },
    {
      "label": "Spain",
      "target": {
        "kind": "country",
        "slug": "es"
      }
    },
    {
      "label": "Sweden",
      "target": {
        "kind": "country",
        "slug": "se"
      }
    },
    {
      "label": "United Kingdom",
      "target": {
        "kind": "country",
        "slug": "gb"
      }
    },
    {
      "label": "United States of America",
      "target": {
        "kind": "country",
        "slug": "us"
      }
    }
  ],
  "end": {
    "line": "There are more ways to browse.",
    "title": "That’s every country"
  },
  "failed": false,
  "kind": "country",
  "meta": {
    "icon": "globe",
    "text": "12 countries"
  },
  "title": "Countries"
}
"""#

    private static let indexDecade = #"""
{
  "chips": [
    {
      "label": "1940s",
      "target": {
        "kind": "decade",
        "slug": "1940s"
      }
    },
    {
      "label": "1950s",
      "target": {
        "kind": "decade",
        "slug": "1950s"
      }
    },
    {
      "label": "1960s",
      "target": {
        "kind": "decade",
        "slug": "1960s"
      }
    },
    {
      "label": "1970s",
      "target": {
        "kind": "decade",
        "slug": "1970s"
      }
    },
    {
      "label": "1980s",
      "target": {
        "kind": "decade",
        "slug": "1980s"
      }
    },
    {
      "label": "1990s",
      "target": {
        "kind": "decade",
        "slug": "1990s"
      }
    },
    {
      "label": "2000s",
      "target": {
        "kind": "decade",
        "slug": "2000s"
      }
    },
    {
      "label": "2010s",
      "target": {
        "kind": "decade",
        "slug": "2010s"
      }
    },
    {
      "label": "2020s",
      "target": {
        "kind": "decade",
        "slug": "2020s"
      }
    }
  ],
  "end": {
    "line": "There are more ways to browse.",
    "title": "That’s every decade"
  },
  "failed": false,
  "kind": "decade",
  "meta": {
    "icon": "calendar",
    "text": "9 decades"
  },
  "title": "Decades"
}
"""#

    private static let indexLanguage = #"""
{
  "chips": [
    {
      "label": "Danish",
      "target": {
        "kind": "language",
        "slug": "da"
      }
    },
    {
      "label": "Dutch",
      "target": {
        "kind": "language",
        "slug": "nl"
      }
    },
    {
      "label": "English",
      "target": {
        "kind": "language",
        "slug": "en"
      }
    },
    {
      "label": "French",
      "target": {
        "kind": "language",
        "slug": "fr"
      }
    },
    {
      "label": "German",
      "target": {
        "kind": "language",
        "slug": "de"
      }
    },
    {
      "label": "Japanese",
      "target": {
        "kind": "language",
        "slug": "ja"
      }
    },
    {
      "label": "Korean",
      "target": {
        "kind": "language",
        "slug": "ko"
      }
    },
    {
      "label": "Spanish",
      "target": {
        "kind": "language",
        "slug": "es"
      }
    },
    {
      "label": "Swedish",
      "target": {
        "kind": "language",
        "slug": "sv"
      }
    }
  ],
  "end": {
    "line": "There are more ways to browse.",
    "title": "That’s every language"
  },
  "failed": false,
  "kind": "language",
  "meta": {
    "icon": "language",
    "text": "9 languages"
  },
  "title": "Languages"
}
"""#

    private static let indexNetwork = #"""
{
  "chips": [
    {
      "label": "ABC",
      "target": {
        "kind": "network",
        "slug": "abc"
      }
    },
    {
      "label": "Adult Swim",
      "target": {
        "kind": "network",
        "slug": "adult-swim"
      }
    },
    {
      "label": "AMC",
      "target": {
        "kind": "network",
        "slug": "amc"
      }
    },
    {
      "label": "Antena 3",
      "target": {
        "kind": "network",
        "slug": "antena-3"
      }
    },
    {
      "label": "Apple TV",
      "target": {
        "kind": "network",
        "slug": "apple-tv"
      }
    },
    {
      "label": "ARTE",
      "target": {
        "kind": "network",
        "slug": "arte"
      }
    },
    {
      "label": "BBC Four",
      "target": {
        "kind": "network",
        "slug": "bbc-four"
      }
    },
    {
      "label": "BBC One",
      "target": {
        "kind": "network",
        "slug": "bbc-one"
      }
    },
    {
      "label": "BBC Three",
      "target": {
        "kind": "network",
        "slug": "bbc-three"
      }
    },
    {
      "label": "BBC Two",
      "target": {
        "kind": "network",
        "slug": "bbc-two"
      }
    },
    {
      "label": "Canal+",
      "target": {
        "kind": "network",
        "slug": "canal-plus"
      }
    },
    {
      "label": "Cartoon Network",
      "target": {
        "kind": "network",
        "slug": "cartoon-network"
      }
    },
    {
      "label": "CBS",
      "target": {
        "kind": "network",
        "slug": "cbs"
      }
    },
    {
      "label": "Channel 4",
      "target": {
        "kind": "network",
        "slug": "channel-4"
      }
    },
    {
      "label": "Comedy Central",
      "target": {
        "kind": "network",
        "slug": "comedy-central"
      }
    },
    {
      "label": "Crave",
      "target": {
        "kind": "network",
        "slug": "crave"
      }
    },
    {
      "label": "Crunchyroll",
      "target": {
        "kind": "network",
        "slug": "crunchyroll"
      }
    },
    {
      "label": "Das Erste",
      "target": {
        "kind": "network",
        "slug": "das-erste"
      }
    },
    {
      "label": "Disney Channel",
      "target": {
        "kind": "network",
        "slug": "disney-channel"
      }
    },
    {
      "label": "Disney+",
      "target": {
        "kind": "network",
        "slug": "disney-plus"
      }
    },
    {
      "label": "DR1",
      "target": {
        "kind": "network",
        "slug": "dr1"
      }
    },
    {
      "label": "DR2",
      "target": {
        "kind": "network",
        "slug": "dr2"
      }
    },
    {
      "label": "Fox",
      "target": {
        "kind": "network",
        "slug": "fox"
      }
    },
    {
      "label": "France 2",
      "target": {
        "kind": "network",
        "slug": "france-2"
      }
    },
    {
      "label": "Fuji TV",
      "target": {
        "kind": "network",
        "slug": "fuji-tv"
      }
    },
    {
      "label": "FX",
      "target": {
        "kind": "network",
        "slug": "fx"
      }
    },
    {
      "label": "Globoplay",
      "target": {
        "kind": "network",
        "slug": "globoplay"
      }
    },
    {
      "label": "HBO",
      "target": {
        "kind": "network",
        "slug": "hbo"
      }
    },
    {
      "label": "History",
      "target": {
        "kind": "network",
        "slug": "history"
      }
    },
    {
      "label": "Hulu",
      "target": {
        "kind": "network",
        "slug": "hulu"
      }
    },
    {
      "label": "ITV1",
      "target": {
        "kind": "network",
        "slug": "itv1"
      }
    },
    {
      "label": "JTBC",
      "target": {
        "kind": "network",
        "slug": "jtbc"
      }
    },
    {
      "label": "KBS2",
      "target": {
        "kind": "network",
        "slug": "kbs2"
      }
    },
    {
      "label": "MBC",
      "target": {
        "kind": "network",
        "slug": "mbc"
      }
    },
    {
      "label": "Movistar Plus",
      "target": {
        "kind": "network",
        "slug": "movistar-plus"
      }
    },
    {
      "label": "MTV",
      "target": {
        "kind": "network",
        "slug": "mtv"
      }
    },
    {
      "label": "NBC",
      "target": {
        "kind": "network",
        "slug": "nbc"
      }
    },
    {
      "label": "Netflix",
      "target": {
        "kind": "network",
        "slug": "netflix"
      }
    },
    {
      "label": "NHK",
      "target": {
        "kind": "network",
        "slug": "nhk"
      }
    },
    {
      "label": "Nickelodeon",
      "target": {
        "kind": "network",
        "slug": "nickelodeon"
      }
    },
    {
      "label": "Nine Network",
      "target": {
        "kind": "network",
        "slug": "nine-network"
      }
    },
    {
      "label": "Nippon TV",
      "target": {
        "kind": "network",
        "slug": "nippon-tv"
      }
    },
    {
      "label": "NRK1",
      "target": {
        "kind": "network",
        "slug": "nrk1"
      }
    },
    {
      "label": "Paramount+",
      "target": {
        "kind": "network",
        "slug": "paramount-plus"
      }
    },
    {
      "label": "PBS",
      "target": {
        "kind": "network",
        "slug": "pbs"
      }
    },
    {
      "label": "Peacock",
      "target": {
        "kind": "network",
        "slug": "peacock"
      }
    },
    {
      "label": "Prime Video",
      "target": {
        "kind": "network",
        "slug": "prime-video"
      }
    },
    {
      "label": "Rai 1",
      "target": {
        "kind": "network",
        "slug": "rai-1"
      }
    },
    {
      "label": "RTL",
      "target": {
        "kind": "network",
        "slug": "rtl"
      }
    },
    {
      "label": "SBS",
      "target": {
        "kind": "network",
        "slug": "sbs"
      }
    },
    {
      "label": "Seven Network",
      "target": {
        "kind": "network",
        "slug": "seven-network"
      }
    },
    {
      "label": "Showtime",
      "target": {
        "kind": "network",
        "slug": "showtime"
      }
    },
    {
      "label": "Sky Atlantic",
      "target": {
        "kind": "network",
        "slug": "sky-atlantic"
      }
    },
    {
      "label": "STARZ",
      "target": {
        "kind": "network",
        "slug": "starz"
      }
    },
    {
      "label": "SVT1",
      "target": {
        "kind": "network",
        "slug": "svt1"
      }
    },
    {
      "label": "SVT2",
      "target": {
        "kind": "network",
        "slug": "svt2"
      }
    },
    {
      "label": "Syfy",
      "target": {
        "kind": "network",
        "slug": "syfy"
      }
    },
    {
      "label": "TBS",
      "target": {
        "kind": "network",
        "slug": "tbs"
      }
    },
    {
      "label": "Telecinco",
      "target": {
        "kind": "network",
        "slug": "telecinco"
      }
    },
    {
      "label": "TF1",
      "target": {
        "kind": "network",
        "slug": "tf1"
      }
    },
    {
      "label": "The CW",
      "target": {
        "kind": "network",
        "slug": "the-cw"
      }
    },
    {
      "label": "TNT",
      "target": {
        "kind": "network",
        "slug": "tnt"
      }
    },
    {
      "label": "TOKYO MX",
      "target": {
        "kind": "network",
        "slug": "tokyo-mx"
      }
    },
    {
      "label": "TV 2",
      "target": {
        "kind": "network",
        "slug": "tv-2"
      }
    },
    {
      "label": "tv asahi",
      "target": {
        "kind": "network",
        "slug": "tv-asahi"
      }
    },
    {
      "label": "TV Tokyo",
      "target": {
        "kind": "network",
        "slug": "tv-tokyo"
      }
    },
    {
      "label": "TV4",
      "target": {
        "kind": "network",
        "slug": "tv4"
      }
    },
    {
      "label": "tvN",
      "target": {
        "kind": "network",
        "slug": "tvn"
      }
    },
    {
      "label": "USA Network",
      "target": {
        "kind": "network",
        "slug": "usa-network"
      }
    },
    {
      "label": "Viaplay",
      "target": {
        "kind": "network",
        "slug": "viaplay"
      }
    },
    {
      "label": "ZDF",
      "target": {
        "kind": "network",
        "slug": "zdf"
      }
    }
  ],
  "end": {
    "line": "There are more ways to browse.",
    "title": "That’s every network"
  },
  "failed": false,
  "kind": "network",
  "meta": {
    "icon": "variantTv",
    "text": "71 networks"
  },
  "title": "Networks"
}
"""#
}
#endif
