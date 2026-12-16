#if DEMO
import Core

/// Discover's demo answers: the App API's contract fixtures as they are
/// (`contract/app/discover*`), so the demo, the snapshots and the UI test
/// draw what the server answers. Any slug of a kind answers its kind's.
/// Generated from the fixtures; regenerate rather than edit.
nonisolated enum DemoDiscoverData {
    static let hub = #"""
{
  "region": "Streaming in the United Kingdom",
  "sections": [
    {
      "cards": null,
      "decade": null,
      "description": {
        "phone": "Shortest first; a wider tile is a longer watch.",
        "wide": "Four lengths on one ruler, shortest first; a wider tile is a longer watch. Ended series sit apart."
      },
      "descriptionIcon": null,
      "duration": [
        {
          "apart": false,
          "grow": 2,
          "range": "Under 6 h",
          "tile": {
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
          "width": 140
        },
        {
          "apart": false,
          "grow": 2.4,
          "range": "6–10 h",
          "tile": {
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
          "width": 160
        },
        {
          "apart": false,
          "grow": 2.9,
          "range": "One season",
          "tile": {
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
          "width": 184
        },
        {
          "apart": false,
          "grow": 3.7,
          "range": "5+ seasons",
          "tile": {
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
          "width": 224
        },
        {
          "apart": true,
          "grow": null,
          "range": "Ended, any length",
          "tile": {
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
          },
          "width": 156
        }
      ],
      "failed": false,
      "genre": null,
      "network": null,
      "shows": null,
      "tiles": null,
      "where": null,
      "id": "duration",
      "kind": "duration",
      "title": "Duration"
    },
    {
      "cards": null,
      "decade": null,
      "description": {
        "phone": "Our curated list, in order",
        "wide": "Our curated list, in order"
      },
      "descriptionIcon": "rule",
      "duration": null,
      "failed": false,
      "genre": null,
      "network": null,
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
      "tiles": null,
      "where": null,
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
      "decade": null,
      "description": {
        "phone": "Keep exploring: rabbit holes from this week’s trending series.",
        "wide": "Keep exploring: rabbit holes from this week’s trending series."
      },
      "descriptionIcon": "rule",
      "duration": null,
      "failed": false,
      "genre": null,
      "network": null,
      "shows": null,
      "tiles": null,
      "where": null,
      "id": "go-deeper",
      "kind": "go-deeper",
      "title": "Go deeper"
    },
    {
      "cards": null,
      "decade": {
        "axis": [
          "Before 2000",
          "2000 to 2019",
          "2020 to now"
        ],
        "cells": [
          {
            "big": false,
            "era": "1989 and older",
            "tile": {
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
            },
            "width": 150
          },
          {
            "big": false,
            "era": "1990",
            "tile": {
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
            "width": 150
          },
          {
            "big": false,
            "era": "2000",
            "tile": {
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
            "width": 150
          },
          {
            "big": false,
            "era": "2010",
            "tile": {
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
            "width": 150
          },
          {
            "big": true,
            "era": "2020",
            "tile": {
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
            "width": 220
          }
        ],
        "now": "now"
      },
      "description": {
        "phone": "By the decade a series first aired. Opens at now; swipe back in time.",
        "wide": "By the decade a series first aired, oldest on the left. Before 1990 opens every older decade."
      },
      "descriptionIcon": null,
      "duration": null,
      "failed": false,
      "genre": null,
      "network": null,
      "shows": null,
      "tiles": null,
      "where": null,
      "id": "decade",
      "kind": "decade",
      "title": "Decade"
    },
    {
      "cards": null,
      "decade": null,
      "description": {
        "phone": "Where a series was made, and the language it was made in.",
        "wide": "Where a series was made, and the language it was made in."
      },
      "descriptionIcon": null,
      "duration": null,
      "failed": false,
      "genre": null,
      "network": null,
      "shows": null,
      "tiles": null,
      "where": [
        {
          "all": {
            "label": "All countries",
            "target": {
              "kind": "country",
              "slug": null
            }
          },
          "icon": "globe",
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
            }
          ],
          "title": "Country"
        },
        {
          "all": {
            "label": "All languages",
            "target": {
              "kind": "language",
              "slug": null
            }
          },
          "icon": "language",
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
            }
          ],
          "title": "Language"
        }
      ],
      "id": "country-and-language",
      "kind": "where",
      "title": "Country and language"
    },
    {
      "cards": null,
      "decade": null,
      "description": {
        "phone": "The channel or service that first showed it.",
        "wide": "The channel or service that first showed it."
      },
      "descriptionIcon": null,
      "duration": null,
      "failed": false,
      "genre": null,
      "network": {
        "all": {
          "label": "All",
          "target": {
            "kind": "network",
            "slug": null
          }
        },
        "essentials": {
          "all": "All 244 Apple TV series",
          "kicker": "Today’s network, a different one each day",
          "logo": {
            "ratio": 4,
            "silhouette": true,
            "src": "https://stub.test/img/logo/Apple%20TV.svg"
          },
          "name": "Apple TV",
          "pill": "All 244 series",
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
          "target": {
            "kind": "network",
            "slug": "apple-tv"
          },
          "title": "Essentials"
        },
        "essentialsFailed": false,
        "more": {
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
        },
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
          }
        ]
      },
      "shows": null,
      "tiles": null,
      "where": null,
      "id": "network",
      "kind": "network",
      "title": "Network"
    },
    {
      "cards": null,
      "decade": null,
      "description": {
        "phone": "Themes from TMDB’s keywords, five we keep coming back to.",
        "wide": "Themes from TMDB’s keywords, five we keep coming back to."
      },
      "descriptionIcon": null,
      "duration": null,
      "failed": false,
      "genre": null,
      "network": null,
      "shows": null,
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
      "where": null,
      "id": "theme",
      "kind": "theme",
      "title": "Theme"
    },
    {
      "cards": null,
      "decade": null,
      "description": {
        "phone": "The wider the tile, the more series.",
        "wide": ""
      },
      "descriptionIcon": null,
      "duration": null,
      "failed": false,
      "genre": {
        "note": "Width follows the number of series (√), one scale for all fifteen",
        "rows": {
          "phone": [
            [
              {
                "min": 109.39999999999999,
                "slug": "drama",
                "weight": 206.07273968259045
              },
              {
                "min": 103.3,
                "slug": "crime",
                "weight": 109.92726031740955
              }
            ],
            [
              {
                "min": 91.2,
                "slug": "western",
                "weight": 98.88514342996818
              },
              {
                "min": 129.6,
                "slug": "documentary",
                "weight": 217.1148565700318
              }
            ],
            [
              {
                "min": 109.39999999999999,
                "slug": "comedy",
                "weight": 209.6664305184689
              },
              {
                "min": 100.8,
                "slug": "thriller",
                "weight": 106.33356948153111
              }
            ],
            [
              {
                "min": 110.39999999999999,
                "slug": "war-politics",
                "weight": 116.28959971278066
              },
              {
                "min": 110.39999999999999,
                "slug": "animation",
                "weight": 199.71040028721936
              }
            ],
            [
              {
                "min": 103.3,
                "slug": "reality",
                "weight": 191.7576046005469
              },
              {
                "min": 97.19999999999999,
                "slug": "mystery",
                "weight": 124.24239539945312
              }
            ],
            [
              {
                "min": 120,
                "slug": "sci-fi-fantasy",
                "weight": 156.88726875687203
              },
              {
                "min": 129.6,
                "slug": "action-adventure",
                "weight": 159.112731243128
              }
            ],
            [
              {
                "min": 97.19999999999999,
                "slug": "family",
                "weight": 125.98883959725741
              },
              {
                "min": 91.2,
                "slug": "romance",
                "weight": 93.17263239914938
              },
              {
                "min": 85,
                "slug": "horror",
                "weight": 86.83852800359317
              }
            ]
          ],
          "wide": [
            [
              {
                "min": 139.39999999999998,
                "slug": "drama",
                "weight": 464.25951747298313
              },
              {
                "min": 133.3,
                "slug": "reality",
                "weight": 287.24592140609815
              },
              {
                "min": 179.36,
                "slug": "war-politics",
                "weight": 181.1935201383719
              },
              {
                "min": 117.92,
                "slug": "thriller",
                "weight": 119.12544544333637
              },
              {
                "min": 115,
                "slug": "romance",
                "weight": 116.17559553921033
              }
            ],
            [
              {
                "min": 115,
                "slug": "horror",
                "weight": 114.94073162277718
              },
              {
                "min": 127.19999999999999,
                "slug": "family",
                "weight": 205.68357672033125
              },
              {
                "min": 220.32,
                "slug": "action-adventure",
                "weight": 233.2232540452589
              },
              {
                "min": 133.3,
                "slug": "crime",
                "weight": 245.02179932031868
              },
              {
                "min": 148.64,
                "slug": "documentary",
                "weight": 369.13063829131386
              }
            ],
            [
              {
                "min": 139.39999999999998,
                "slug": "comedy",
                "weight": 328.51344683880507
              },
              {
                "min": 133.3,
                "slug": "animation",
                "weight": 313.3740208795429
              },
              {
                "min": 199.84,
                "slug": "sci-fi-fantasy",
                "weight": 227.89125765714337
              },
              {
                "min": 127.19999999999999,
                "slug": "mystery",
                "weight": 181.42294544981485
              },
              {
                "min": 115,
                "slug": "western",
                "weight": 116.79832917469376
              }
            ]
          ]
        },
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
        ]
      },
      "network": null,
      "shows": null,
      "tiles": null,
      "where": null,
      "id": "genre",
      "kind": "genre",
      "title": "Genre"
    }
  ],
  "subtitle": "Six ways into every series, and our all-time favourites. Every tile opens its own page.",
  "title": "Discover",
  "updated": "Updated Nov 12"
}
"""#

    /// A length's grid read on (`…/more?cursor=`): one page, then the end.
    static let more = #"""
{
  "nextCursor": null,
  "shows": [
    {
      "id": 100031,
      "poster": "https://stub.test/img/poster/Chernobyl.svg",
      "title": "Chernobyl",
      "year": "",
      "runtime": "5h 25m"
    },
    {
      "id": 100016,
      "poster": "https://stub.test/img/poster/Adolescence.svg",
      "title": "Adolescence",
      "year": "",
      "runtime": "4h"
    },
    {
      "id": 100041,
      "poster": "https://stub.test/img/poster/Baby%20Reindeer.svg",
      "title": "Baby Reindeer",
      "year": "",
      "runtime": "4h 5m"
    },
    {
      "id": 100026,
      "poster": "https://stub.test/img/poster/Eric.svg",
      "title": "Eric",
      "year": "",
      "runtime": "6h"
    },
    {
      "id": 100091,
      "poster": "https://stub.test/img/poster/Devs.svg",
      "title": "Devs",
      "year": "",
      "runtime": "6h 40m"
    },
    {
      "id": 100017,
      "poster": "https://stub.test/img/poster/Black%20Rabbit.svg",
      "title": "Black Rabbit",
      "year": "",
      "runtime": "7h 20m"
    },
    {
      "id": 100011,
      "poster": "https://stub.test/img/poster/Task.svg",
      "title": "Task",
      "year": "",
      "runtime": "7h"
    }
  ]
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
  "dotMap": {
    "phone": {
      "cells": "AF8BAwAuAQMAIQIBAAwBAwAhAgEADQECAC4BAQABAQEALwECAC4BAwAdAgEAEgEBAB0CAQARAQIAHQIBABEBAgAXAgEAAgIEABIBAQAWAgEAAgIEAC0CAwAqAgEAAQIBAAECBwAoAgEAAQIHACoCBwApAgcAKwIFACwCBQAtAgYAKAIBAAECBwAmAQEAAgIBAAECBwAjAQICAwACAgcAIwECAgQABAIEACMBAQIFAAQCBgAeAQQCBAAFAgcAHQEHAAcCBgAeAQcABgIGAB4BBwADAgEAAQIIAAoBAgARAQcAAwIJAAkBBAARAQcABAILAAYBBAAQAQcABQILAAYBBAAQAQUABgIMAAYBBAAQAQMABwIMAAYBBQAQAQEADAIIAAYBAQABAQQAHAILAAIBCAAbAgoAAgEKABoCAwAKAQoAGQIBAA0BCgAmAQsAIAEBAAMBDQAhARAAIQEQABsBAwABARIAGwEWABsBFgAfARIAIAERACABEQAgAREAIgEP",
      "cols": 49,
      "pitch": 8,
      "rows": 52
    },
    "wide": {
      "cells": "AAEBBABZAgEADgELAAEBBQBYAgEADgEBAAIBCAACAQQAZwELAGwBAQACAQkAbQELAGwBDABaAgEAEwEJAFsCAQASAQgAXQIBABIBCABWAgEAAwIEABQBBQBWAgIAAgIEABUBAwBcAgMAdAIJABkBAQBVAggAGQECAFYCBwAXAQQAVQIIABYBAQABAQIAVQIIABgBAwBVAgEAAQIGABcBBQBWAgUAGAEEAFUCAQACAgYAFgEEAFYCAgABAgYAFQEDAAEBAQBSAQEABAIHABYBAgABAQEAUAECAgMAAgIIABUBAwBQAQICBAAFAgUAFAEEAFECBQAFAgYAFAEDAE0BBQIBAQECAgACAQEAAwIGABMBBABMAQgABwIGABQBAwBNAQcABwIGABABAgABAQQATQEHAAQCAQACAgcADAECAAEBBwBOAQcAAwIKAAsBCwBNAQcABQIMAAYBDQBNAQcABQIMAAYBDQBLAQkABAINAAYBDQBMAQUABQIOAAYBDgBNAQIACgIKAAcBDgBbAgoAAwEQAFgCDAACARIAWAIGAAcBEwBXAgMACwETAFUCAgAOARMAYwEVAF4BAQADARYAXgEaAF4BGgBYASAAWAEgAFgBIABbAR0AXAEcAF0BGw==",
      "cols": 120,
      "pitch": 12,
      "rows": 50
    }
  },
  "end": {
    "line": "Try another country next.",
    "title": {
      "phone": "That’s the United Kingdom",
      "wide": "That’s United Kingdom"
    }
  },
  "glow": null,
  "ground": "#222211",
  "hero": {
    "chips": [],
    "spotlightFailed": false,
    "chipsHeading": "",
    "crumb": "Countries",
    "crumbHub": "",
    "crumbTarget": {
      "kind": "country",
      "slug": null
    },
    "facts": [],
    "line": {
      "phone": "",
      "wide": ""
    },
    "logo": null,
    "meta": [
      {
        "icon": "globe",
        "text": {
          "phone": "GB",
          "wide": "GB"
        }
      },
      {
        "icon": "season",
        "text": {
          "phone": "7,240 series",
          "wide": "7,240 series"
        }
      },
      {
        "icon": "language",
        "text": {
          "phone": "",
          "wide": "Mostly in English"
        }
      }
    ],
    "nativeName": null,
    "scripts": null,
    "spotlight": null,
    "titleLang": "",
    "title": "United Kingdom"
  },
  "kind": "country",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "country-start",
      "kind": "start",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [
        {
          "kicker": "Everyone’s favourite",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2013",
                "wide": "2013"
              }
            },
            {
              "icon": "variantTv",
              "text": {
                "phone": "BBC Two",
                "wide": "BBC Two"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "",
                "wide": "34h 48m"
              }
            }
          ],
          "show": {
            "id": 100004,
            "poster": "https://stub.test/img/poster/Peaky%20Blinders.svg",
            "title": "Peaky Blinders",
            "year": "2013"
          },
          "why": "36 episodes, 34h 48m in all"
        },
        {
          "kicker": "One weekend",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2016",
                "wide": "2016"
              }
            },
            {
              "icon": "variantTv",
              "text": {
                "phone": "BBC Three",
                "wide": "BBC Three"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "",
                "wide": "5h 24m"
              }
            }
          ],
          "show": {
            "id": 100040,
            "poster": "https://stub.test/img/poster/Fleabag.svg",
            "title": "Fleabag",
            "year": "2016"
          },
          "why": "12 episodes, 5h 24m in all"
        },
        {
          "kicker": "The long haul",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2011",
                "wide": "2011"
              }
            },
            {
              "icon": "variantTv",
              "text": {
                "phone": "Channel 4",
                "wide": "Channel 4"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "",
                "wide": "33h"
              }
            }
          ],
          "show": {
            "id": 100045,
            "poster": "https://stub.test/img/poster/Black%20Mirror.svg",
            "title": "Black Mirror",
            "year": "2011"
          },
          "why": "33 episodes, 33h 0m in all"
        }
      ],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Where to start",
        "wide": "Where to start"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "country-made-for",
      "kind": "switch",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100042,
              "poster": "https://stub.test/img/poster/Doctor%20Who.svg",
              "title": "Doctor Who",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100059,
              "poster": "https://stub.test/img/poster/Luther.svg",
              "title": "Luther",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100009,
              "poster": "https://stub.test/img/poster/The%20Night%20Manager.svg",
              "title": "The Night Manager",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100020,
              "poster": "https://stub.test/img/poster/Life%20on%20Mars.svg",
              "title": "Life on Mars",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100063,
              "poster": "https://stub.test/img/poster/Shetland.svg",
              "title": "Shetland",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100043,
              "poster": "https://stub.test/img/poster/The%20Traitors.svg",
              "title": "The Traitors",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100044,
              "poster": "https://stub.test/img/poster/The%20Celebrity%20Traitors.svg",
              "title": "The Celebrity Traitors",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100061,
              "poster": "https://stub.test/img/poster/Prime%20Suspect.svg",
              "title": "Prime Suspect",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100062,
              "poster": "https://stub.test/img/poster/Cracker.svg",
              "title": "Cracker",
              "year": "",
              "runtime": ""
            }
          ]
        }
      ],
      "title": {
        "phone": "Made for",
        "wide": "Made for"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": "calendar",
      "id": "country-new",
      "kind": "row",
      "landscape": [],
      "neverRepeat": {
        "candidates": [
          {
            "id": 100016,
            "poster": "https://stub.test/img/poster/Adolescence.svg",
            "title": "Adolescence",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100041,
            "poster": "https://stub.test/img/poster/Baby%20Reindeer.svg",
            "title": "Baby Reindeer",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100012,
            "poster": "https://stub.test/img/poster/MobLand.svg",
            "title": "MobLand",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100010,
            "poster": "https://stub.test/img/poster/Dept.%20Q.svg",
            "title": "Dept. Q",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100026,
            "poster": "https://stub.test/img/poster/Eric.svg",
            "title": "Eric",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100018,
            "poster": "https://stub.test/img/poster/A%20Thousand%20Blows.svg",
            "title": "A Thousand Blows",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100044,
            "poster": "https://stub.test/img/poster/The%20Celebrity%20Traitors.svg",
            "title": "The Celebrity Traitors",
            "year": "",
            "runtime": ""
          }
        ],
        "drops": [
          {
            "ids": [
              100029,
              100042,
              100059,
              100009,
              100007,
              100020,
              100063,
              100043,
              100044
            ],
            "switch": "country-made-for",
            "tab": "bbc-one"
          },
          {
            "ids": [
              100068,
              100061,
              100062
            ],
            "switch": "country-made-for",
            "tab": "itv1"
          }
        ],
        "limit": 20
      },
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100016,
          "poster": "https://stub.test/img/poster/Adolescence.svg",
          "title": "Adolescence",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100041,
          "poster": "https://stub.test/img/poster/Baby%20Reindeer.svg",
          "title": "Baby Reindeer",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100012,
          "poster": "https://stub.test/img/poster/MobLand.svg",
          "title": "MobLand",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100010,
          "poster": "https://stub.test/img/poster/Dept.%20Q.svg",
          "title": "Dept. Q",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100026,
          "poster": "https://stub.test/img/poster/Eric.svg",
          "title": "Eric",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100018,
          "poster": "https://stub.test/img/poster/A%20Thousand%20Blows.svg",
          "title": "A Thousand Blows",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "First aired in the last 3 years",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "New from the UK",
        "wide": "New from United Kingdom"
      }
    }
  ],
  "slug": "gb",
  "wash": null
}
"""#

    private static let landingDecade = #"""
{
  "dotMap": null,
  "end": {
    "line": "Try another decade next.",
    "title": {
      "phone": "That’s the 2010s",
      "wide": "That’s the 2010s"
    }
  },
  "glow": null,
  "ground": "#221122",
  "hero": {
    "chips": [],
    "spotlightFailed": false,
    "chipsHeading": "",
    "crumb": "Decades",
    "crumbHub": "",
    "crumbTarget": {
      "kind": "decade",
      "slug": null
    },
    "facts": [],
    "line": {
      "phone": "",
      "wide": ""
    },
    "logo": null,
    "meta": [
      {
        "icon": "calendar",
        "text": {
          "phone": "2010 to 2019",
          "wide": "2010 to 2019"
        }
      },
      {
        "icon": "season",
        "text": {
          "phone": "",
          "wide": "20,000+ series"
        }
      },
      {
        "icon": "user",
        "text": {
          "phone": "By votes",
          "wide": "Sized by how many people rated them"
        }
      }
    ],
    "nativeName": null,
    "scripts": null,
    "spotlight": null,
    "titleLang": "",
    "title": "2010s"
  },
  "kind": "decade",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "landscape",
      "kind": "landscape",
      "landscape": [
        {
          "backdrop": "https://stub.test/img/backdrop/Game%20of%20Thrones.svg",
          "bar": 100,
          "cell": {
            "height": 55.893,
            "left": 0,
            "top": 0,
            "votesLine": true,
            "width": 35.033
          },
          "id": 100033,
          "kicker": "Most rated of the decade",
          "meta": [
            {
              "icon": "calendar",
              "text": "2011"
            },
            {
              "icon": "variantTv",
              "text": "HBO"
            },
            {
              "icon": "season",
              "text": "8 seasons"
            }
          ],
          "reason": "The most-rated series of the decade on TMDB: eight seasons, finished in 2019.",
          "seasons": "8 seasons",
          "title": "Game of Thrones",
          "votes": "24,000"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Money%20Heist.svg",
          "bar": 79,
          "cell": {
            "height": 44.107,
            "left": 0,
            "top": 55.893,
            "votesLine": true,
            "width": 35.033
          },
          "id": 100027,
          "kicker": "Number 2 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2017"
            },
            {
              "icon": "variantTv",
              "text": "Antena 3"
            },
            {
              "icon": "season",
              "text": "3 seasons"
            }
          ],
          "reason": "The second most-rated series of the decade on TMDB: three seasons, finished in 2020.",
          "seasons": "3 seasons",
          "title": "Money Heist",
          "votes": "19,000"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Stranger%20Things.svg",
          "bar": 75,
          "cell": {
            "height": 62.143,
            "left": 35.033,
            "top": 0,
            "votesLine": true,
            "width": 23.684
          },
          "id": 100037,
          "kicker": "Number 3 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2016"
            },
            {
              "icon": "variantTv",
              "text": "Netflix"
            },
            {
              "icon": "season",
              "text": "5 seasons"
            }
          ],
          "reason": "The third most-rated series of the decade on TMDB: five seasons, finished in 2021.",
          "seasons": "5 seasons",
          "title": "Stranger Things",
          "votes": "18,000"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/The%20Boys.svg",
          "bar": 46,
          "cell": {
            "height": 37.857,
            "left": 35.033,
            "top": 62.143,
            "votesLine": true,
            "width": 23.684
          },
          "id": 100038,
          "kicker": "Number 4 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2019"
            },
            {
              "icon": "variantTv",
              "text": "Prime Video"
            },
            {
              "icon": "season",
              "text": "5 seasons"
            }
          ],
          "reason": "The fourth most-rated series of the decade on TMDB: five seasons, finished in 2024.",
          "seasons": "5 seasons",
          "title": "The Boys",
          "votes": "11,000"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Peaky%20Blinders.svg",
          "bar": 42,
          "cell": {
            "height": 38.393,
            "left": 58.717,
            "top": 0,
            "votesLine": true,
            "width": 21.382
          },
          "id": 100004,
          "kicker": "Number 5 by attention",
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
              "icon": "season",
              "text": "6 seasons"
            }
          ],
          "reason": "The fifth most-rated series of the decade on TMDB: six seasons, finished in 2019.",
          "seasons": "6 seasons",
          "title": "Peaky Blinders",
          "votes": "10,100"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Sherlock.svg",
          "bar": 39,
          "cell": {
            "height": 38.393,
            "left": 80.099,
            "top": 0,
            "votesLine": true,
            "width": 19.901
          },
          "id": 100029,
          "kicker": "Number 6 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2010"
            },
            {
              "icon": "variantTv",
              "text": "BBC One"
            },
            {
              "icon": "season",
              "text": "4 seasons"
            }
          ],
          "reason": "The sixth most-rated series of the decade on TMDB: four seasons, finished in 2014.",
          "seasons": "4 seasons",
          "title": "Sherlock",
          "votes": "9,400"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Attack%20on%20Titan.svg",
          "bar": 30,
          "cell": {
            "height": 31.25,
            "left": 58.717,
            "top": 38.393,
            "votesLine": true,
            "width": 18.75
          },
          "id": 100096,
          "kicker": "Number 7 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2013"
            },
            {
              "icon": "variantTv",
              "text": "MBS"
            },
            {
              "icon": "season",
              "text": "4 seasons"
            }
          ],
          "reason": "The seventh most-rated series of the decade on TMDB: four seasons, finished in 2017.",
          "seasons": "4 seasons",
          "title": "Attack on Titan",
          "votes": "7,200"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Dark.svg",
          "bar": 29,
          "cell": {
            "height": 30.357,
            "left": 58.717,
            "top": 69.643,
            "votesLine": true,
            "width": 18.75
          },
          "id": 100023,
          "kicker": "Number 8 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2017"
            },
            {
              "icon": "variantTv",
              "text": "Netflix"
            },
            {
              "icon": "season",
              "text": "3 seasons"
            }
          ],
          "reason": "The eighth most-rated series of the decade on TMDB: three seasons, finished in 2020.",
          "seasons": "3 seasons",
          "title": "Dark",
          "votes": "7,000"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Chernobyl.svg",
          "bar": 25,
          "cell": {
            "height": 42.143,
            "left": 77.467,
            "top": 38.393,
            "votesLine": false,
            "width": 11.842
          },
          "id": 100031,
          "kicker": "Number 9 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2019"
            },
            {
              "icon": "variantTv",
              "text": "HBO"
            },
            {
              "icon": "season",
              "text": "5 episodes"
            }
          ],
          "reason": "The ninth most-rated series of the decade on TMDB: five episodes, finished in 2020.",
          "seasons": "5 episodes",
          "title": "Chernobyl",
          "votes": "6,100"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Better%20Call%20Saul.svg",
          "bar": 23,
          "cell": {
            "height": 42.143,
            "left": 89.309,
            "top": 38.393,
            "votesLine": false,
            "width": 10.691
          },
          "id": 100001,
          "kicker": "Number 10 by attention",
          "meta": [
            {
              "icon": "calendar",
              "text": "2015"
            },
            {
              "icon": "variantTv",
              "text": "AMC"
            },
            {
              "icon": "season",
              "text": "6 seasons"
            }
          ],
          "reason": "The tenth most-rated series of the decade on TMDB: six seasons, finished in 2021.",
          "seasons": "6 seasons",
          "title": "Better Call Saul",
          "votes": "5,500"
        },
        {
          "backdrop": "https://stub.test/img/backdrop/Black%20Mirror.svg",
          "bar": 23,
          "cell": {
            "height": 19.464,
            "left": 77.467,
            "top": 80.536,
            "votesLine": false,
            "width": 22.533
          },
          "id": 100045,
          "kicker": "Number 11 by attention",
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
              "icon": "season",
              "text": "7 seasons"
            }
          ],
          "reason": "The eleventh most-rated series of the decade on TMDB: seven seasons, finished in 2018.",
          "seasons": "7 seasons",
          "title": "Black Mirror",
          "votes": "5,400"
        }
      ],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "The decade by attention",
        "wide": "The decade by attention"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": "eye",
      "id": "missed",
      "kind": "row",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100071,
          "poster": "https://stub.test/img/poster/Reply%201988.svg",
          "title": "Reply 1988",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100072,
          "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
          "title": "Guardian: The Lonely and Great God",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100076,
          "poster": "https://stub.test/img/poster/SKY%20Castle.svg",
          "title": "SKY Castle",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100079,
          "poster": "https://stub.test/img/poster/Borgen.svg",
          "title": "Borgen",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100007,
          "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
          "title": "Line of Duty",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100085,
          "poster": "https://stub.test/img/poster/Bosch.svg",
          "title": "Bosch",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100028,
          "poster": "https://stub.test/img/poster/The%20Bridge.svg",
          "title": "The Bridge",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100025,
          "poster": "https://stub.test/img/poster/Top%20Boy%20(2019).svg",
          "title": "Top Boy (2019)",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100068,
          "poster": "https://stub.test/img/poster/Endeavour.svg",
          "title": "Endeavour",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100103,
          "poster": "https://stub.test/img/poster/Midnight%20Diner%3A%20Tokyo%20Stories.svg",
          "title": "Midnight Diner: Tokyo Stories",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100052,
          "poster": "https://stub.test/img/poster/For%20All%20Mankind.svg",
          "title": "For All Mankind",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100108,
          "poster": "https://stub.test/img/poster/The%20Deuce.svg",
          "title": "The Deuce",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100024,
          "poster": "https://stub.test/img/poster/Top%20Boy.svg",
          "title": "Top Boy",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100104,
          "poster": "https://stub.test/img/poster/Hanzawa%20Naoki.svg",
          "title": "Hanzawa Naoki",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100060,
          "poster": "https://stub.test/img/poster/The%20Fall.svg",
          "title": "The Fall",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100088,
          "poster": "https://stub.test/img/poster/The%20Morning%20Show.svg",
          "title": "The Morning Show",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100086,
          "poster": "https://stub.test/img/poster/Sneaky%20Pete.svg",
          "title": "Sneaky Pete",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100015,
          "poster": "https://stub.test/img/poster/Mocro%20Maffia.svg",
          "title": "Mocro Maffia",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100087,
          "poster": "https://stub.test/img/poster/Billions.svg",
          "title": "Billions",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100057,
          "poster": "https://stub.test/img/poster/Louie.svg",
          "title": "Louie",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "Rated as well, seen by a fraction",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Missed by most",
        "wide": "Missed by most"
      }
    }
  ],
  "slug": "2010s",
  "wash": null
}
"""#

    private static let landingDuration = #"""
{
  "dotMap": null,
  "end": {
    "line": "Try another length next.",
    "title": {
      "phone": "That’s under 6 hours",
      "wide": "That’s under 6 hours"
    }
  },
  "glow": null,
  "ground": "#1c2223",
  "hero": {
    "chips": [],
    "spotlightFailed": false,
    "chipsHeading": "",
    "crumb": "Duration",
    "crumbHub": "duration",
    "crumbTarget": null,
    "facts": [],
    "line": {
      "phone": "Miniseries under six hours in all.",
      "wide": "Miniseries under six hours in all."
    },
    "logo": null,
    "meta": [
      {
        "icon": "clock",
        "text": {
          "phone": "Under 6 h",
          "wide": "Under 6 h"
        }
      },
      {
        "icon": "season",
        "text": {
          "phone": "1,104 miniseries",
          "wide": "1,104 miniseries"
        }
      }
    ],
    "nativeName": null,
    "scripts": null,
    "spotlight": null,
    "titleLang": "",
    "title": "Under 6 hours"
  },
  "kind": "duration",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "duration-list",
      "kind": "grid",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100031,
          "poster": "https://stub.test/img/poster/Chernobyl.svg",
          "title": "Chernobyl",
          "year": "",
          "runtime": "5h 25m"
        },
        {
          "id": 100016,
          "poster": "https://stub.test/img/poster/Adolescence.svg",
          "title": "Adolescence",
          "year": "",
          "runtime": "4h"
        },
        {
          "id": 100041,
          "poster": "https://stub.test/img/poster/Baby%20Reindeer.svg",
          "title": "Baby Reindeer",
          "year": "",
          "runtime": "4h 5m"
        },
        {
          "id": 100026,
          "poster": "https://stub.test/img/poster/Eric.svg",
          "title": "Eric",
          "year": "",
          "runtime": "6h"
        },
        {
          "id": 100091,
          "poster": "https://stub.test/img/poster/Devs.svg",
          "title": "Devs",
          "year": "",
          "runtime": "6h 40m"
        },
        {
          "id": 100017,
          "poster": "https://stub.test/img/poster/Black%20Rabbit.svg",
          "title": "Black Rabbit",
          "year": "",
          "runtime": "7h 20m"
        },
        {
          "id": 100011,
          "poster": "https://stub.test/img/poster/Task.svg",
          "title": "Task",
          "year": "",
          "runtime": "7h"
        }
      ],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "All series",
        "wide": "All series"
      }
    }
  ],
  "slug": "under-6-hours",
  "wash": null
}
"""#

    private static let landingGenre = #"""
{
  "dotMap": null,
  "end": {
    "line": "Try another genre next.",
    "title": {
      "phone": "That’s the best of crime",
      "wide": "That’s the best of crime"
    }
  },
  "glow": {
    "fade": 60,
    "height": 90,
    "strength": 0.16,
    "width": 70,
    "x": 15,
    "y": 0,
    "colour": "#a74aba"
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
    "spotlightFailed": false,
    "chipsHeading": "",
    "crumb": "Genres",
    "crumbHub": "",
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
    "line": {
      "phone": "Detectives, gangsters, heists and the people who chase them.",
      "wide": "Detectives, gangsters, heists and the people who chase them."
    },
    "logo": null,
    "meta": [
      {
        "icon": "season",
        "text": {
          "phone": "10,927 series",
          "wide": "10,927 series"
        }
      },
      {
        "icon": "tag",
        "text": {
          "phone": "With Drama, Mystery",
          "wide": "Often with Drama and Mystery"
        }
      }
    ],
    "nativeName": null,
    "scripts": null,
    "spotlight": null,
    "titleLang": "",
    "title": "Crime"
  },
  "kind": "genre",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": "trending",
      "id": "trending",
      "kind": "row",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100027,
          "poster": "https://stub.test/img/poster/Money%20Heist.svg",
          "title": "Money Heist",
          "year": "",
          "runtime": ""
        },
        {
          "id": 1396,
          "poster": "https://stub.test/img/poster/Breaking%20Bad.svg",
          "title": "Breaking Bad",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100004,
          "poster": "https://stub.test/img/poster/Peaky%20Blinders.svg",
          "title": "Peaky Blinders",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100029,
          "poster": "https://stub.test/img/poster/Sherlock.svg",
          "title": "Sherlock",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100023,
          "poster": "https://stub.test/img/poster/Dark.svg",
          "title": "Dark",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "This week on TMDB",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Trending in Crime",
        "wide": "Trending in Crime"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "start",
      "kind": "start",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [
        {
          "kicker": "A night",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2025",
                "wide": "2025"
              }
            },
            {
              "icon": "season",
              "text": {
                "phone": "",
                "wide": "4 episodes"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "4h",
                "wide": "4h"
              }
            }
          ],
          "show": {
            "id": 100016,
            "poster": "https://stub.test/img/poster/Adolescence.svg",
            "title": "Adolescence",
            "year": "2025"
          },
          "why": "4 episodes, 4h 0m in all"
        },
        {
          "kicker": "A weekend",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2014",
                "wide": "2014"
              }
            },
            {
              "icon": "season",
              "text": {
                "phone": "",
                "wide": "10 episodes"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "8h 50m",
                "wide": "8h 50m"
              }
            }
          ],
          "show": {
            "id": 100115,
            "poster": "https://stub.test/img/poster/Fargo.svg",
            "title": "Fargo",
            "year": "2014"
          },
          "why": "10 episodes, 8h 50m in all"
        },
        {
          "kicker": "The long haul",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2015",
                "wide": "2015"
              }
            },
            {
              "icon": "season",
              "text": {
                "phone": "",
                "wide": "63 episodes"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "48h 18m",
                "wide": "48h 18m"
              }
            }
          ],
          "show": {
            "id": 100001,
            "poster": "https://stub.test/img/poster/Better%20Call%20Saul.svg",
            "title": "Better Call Saul",
            "year": "2015"
          },
          "why": "63 episodes, 48h 18m in all"
        }
      ],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Where to start",
        "wide": "Where to start"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "kind",
      "kind": "switch",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100064,
              "poster": "https://stub.test/img/poster/Brooklyn%20Nine-Nine.svg",
              "title": "Brooklyn Nine-Nine",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100059,
              "poster": "https://stub.test/img/poster/Luther.svg",
              "title": "Luther",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100010,
              "poster": "https://stub.test/img/poster/Dept.%20Q.svg",
              "title": "Dept. Q",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100068,
              "poster": "https://stub.test/img/poster/Endeavour.svg",
              "title": "Endeavour",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100061,
              "poster": "https://stub.test/img/poster/Prime%20Suspect.svg",
              "title": "Prime Suspect",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100063,
              "poster": "https://stub.test/img/poster/Shetland.svg",
              "title": "Shetland",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100062,
              "poster": "https://stub.test/img/poster/Cracker.svg",
              "title": "Cracker",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100058,
              "poster": "https://stub.test/img/poster/True%20Detective.svg",
              "title": "True Detective",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100059,
              "poster": "https://stub.test/img/poster/Luther.svg",
              "title": "Luther",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100060,
              "poster": "https://stub.test/img/poster/The%20Fall.svg",
              "title": "The Fall",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100062,
              "poster": "https://stub.test/img/poster/Cracker.svg",
              "title": "Cracker",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100012,
              "poster": "https://stub.test/img/poster/MobLand.svg",
              "title": "MobLand",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100018,
              "poster": "https://stub.test/img/poster/A%20Thousand%20Blows.svg",
              "title": "A Thousand Blows",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100015,
              "poster": "https://stub.test/img/poster/Mocro%20Maffia.svg",
              "title": "Mocro Maffia",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100064,
              "poster": "https://stub.test/img/poster/Brooklyn%20Nine-Nine.svg",
              "title": "Brooklyn Nine-Nine",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100083,
              "poster": "https://stub.test/img/poster/Reacher.svg",
              "title": "Reacher",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100006,
              "poster": "https://stub.test/img/poster/The%20Rookie.svg",
              "title": "The Rookie",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100019,
              "poster": "https://stub.test/img/poster/The%20Penguin.svg",
              "title": "The Penguin",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100030,
              "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
              "title": "Mare of Easttown",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100014,
              "poster": "https://stub.test/img/poster/Barry.svg",
              "title": "Barry",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100060,
              "poster": "https://stub.test/img/poster/The%20Fall.svg",
              "title": "The Fall",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100085,
              "poster": "https://stub.test/img/poster/Bosch.svg",
              "title": "Bosch",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100028,
              "poster": "https://stub.test/img/poster/The%20Bridge.svg",
              "title": "The Bridge",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100032,
              "poster": "https://stub.test/img/poster/Deadwood.svg",
              "title": "Deadwood",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100011,
              "poster": "https://stub.test/img/poster/Task.svg",
              "title": "Task",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100025,
              "poster": "https://stub.test/img/poster/Top%20Boy%20(2019).svg",
              "title": "Top Boy (2019)",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100080,
              "poster": "https://stub.test/img/poster/The%20Killing.svg",
              "title": "The Killing",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100061,
              "poster": "https://stub.test/img/poster/Prime%20Suspect.svg",
              "title": "Prime Suspect",
              "year": "",
              "runtime": ""
            }
          ]
        }
      ],
      "title": {
        "phone": "Crime by kind",
        "wide": "Crime by kind"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": "star",
      "id": "best",
      "kind": "ranked",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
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
      "title": {
        "phone": "The 22 best crime series",
        "wide": "The 22 best crime series"
      }
    }
  ],
  "slug": "crime",
  "wash": null
}
"""#

    private static let landingLanguage = #"""
{
  "dotMap": null,
  "end": {
    "line": "Try another language next.",
    "title": {
      "phone": "That’s Japanese",
      "wide": "That’s Japanese"
    }
  },
  "glow": null,
  "ground": "#211122",
  "hero": {
    "chips": [],
    "spotlightFailed": false,
    "chipsHeading": "",
    "crumb": "Languages",
    "crumbHub": "",
    "crumbTarget": {
      "kind": "language",
      "slug": null
    },
    "facts": [],
    "line": {
      "phone": "",
      "wide": ""
    },
    "logo": null,
    "meta": [
      {
        "icon": "language",
        "text": {
          "phone": "Japanese",
          "wide": "Japanese"
        }
      },
      {
        "icon": "season",
        "text": {
          "phone": "16,900 series",
          "wide": "16,900 series"
        }
      },
      {
        "icon": "variantT",
        "text": {
          "phone": "",
          "wide": "Titles as they were written"
        }
      }
    ],
    "nativeName": null,
    "scripts": {
      "label": "Show titles in",
      "tabs": [
        {
          "key": "native",
          "label": "日本語",
          "lang": "ja"
        },
        {
          "key": "romanized",
          "label": "Rōmaji",
          "lang": "ja-Latn"
        },
        {
          "key": "english",
          "label": "English",
          "lang": ""
        }
      ]
    },
    "spotlight": null,
    "titleLang": "ja",
    "title": "日本語"
  },
  "kind": "language",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": "user",
      "id": "start",
      "kind": "row",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100096,
          "poster": "https://stub.test/img/poster/Attack%20on%20Titan.svg",
          "title": "Attack on Titan",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100102,
          "poster": "https://stub.test/img/poster/One%20Piece.svg",
          "title": "One Piece",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100100,
          "poster": "https://stub.test/img/poster/Death%20Note.svg",
          "title": "Death Note",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100097,
          "poster": "https://stub.test/img/poster/Alice%20in%20Borderland.svg",
          "title": "Alice in Borderland",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100098,
          "poster": "https://stub.test/img/poster/Fullmetal%20Alchemist%3A%20Brotherhood.svg",
          "title": "Fullmetal Alchemist: Brotherhood",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "Most rated",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Start here",
        "wide": "Start here"
      }
    },
    {
      "cards": [
        {
          "colour": "#9a7550",
          "id": 100101,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "1998",
                "wide": "1998"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Animation"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "カウボーイビバップ",
              "otherLang": "ja",
              "title": "Cowboy Bebop"
            },
            "native": {
              "lang": "ja",
              "other": "Cowboy Bebop",
              "otherLang": "en",
              "title": "カウボーイビバップ"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Cowboy Bebop",
              "otherLang": "en",
              "title": "Kaubōi Bibappu"
            }
          }
        },
        {
          "colour": "#d8d050",
          "id": 100056,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2022",
                "wide": "2022"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Animation"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "サイバーパンク エッジランナーズ",
              "otherLang": "ja",
              "title": "Cyberpunk: Edgerunners"
            },
            "native": {
              "lang": "ja",
              "other": "Cyberpunk: Edgerunners",
              "otherLang": "en",
              "title": "サイバーパンク エッジランナーズ"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Cyberpunk: Edgerunners",
              "otherLang": "en",
              "title": "Cyberpunk: Edgerunners"
            }
          }
        },
        {
          "colour": "#d98a9a",
          "id": 100099,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2023",
                "wide": "2023"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Animation"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "葬送のフリーレン",
              "otherLang": "ja",
              "title": "Frieren: Beyond Journey’s End"
            },
            "native": {
              "lang": "ja",
              "other": "Frieren: Beyond Journey’s End",
              "otherLang": "en",
              "title": "葬送のフリーレン"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Frieren: Beyond Journey’s End",
              "otherLang": "en",
              "title": "Sōsō no Furīren"
            }
          }
        },
        {
          "colour": "#c48a3a",
          "id": 100005,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2004",
                "wide": "2004"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Animation"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "MONSTER",
              "otherLang": "ja",
              "title": "Monster"
            },
            "native": {
              "lang": "ja",
              "other": "Monster",
              "otherLang": "en",
              "title": "MONSTER"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Monster",
              "otherLang": "en",
              "title": "Monster"
            }
          }
        },
        {
          "colour": "#6a8a5a",
          "id": 100106,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2005",
                "wide": "2005"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Animation"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "蟲師",
              "otherLang": "ja",
              "title": "Mushi-Shi"
            },
            "native": {
              "lang": "ja",
              "other": "Mushi-Shi",
              "otherLang": "en",
              "title": "蟲師"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Mushi-Shi",
              "otherLang": "en",
              "title": "Mushishi"
            }
          }
        },
        {
          "colour": "#4a6a9a",
          "id": 100103,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2016",
                "wide": "2016"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Live action"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "深夜食堂",
              "otherLang": "ja",
              "title": "Midnight Diner: Tokyo Stories"
            },
            "native": {
              "lang": "ja",
              "other": "Midnight Diner: Tokyo Stories",
              "otherLang": "en",
              "title": "深夜食堂"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Midnight Diner: Tokyo Stories",
              "otherLang": "en",
              "title": "Shin’ya Shokudō"
            }
          }
        },
        {
          "colour": "#c7a24a",
          "id": 100105,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2022",
                "wide": "2022"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Live action"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "初恋",
              "otherLang": "ja",
              "title": "First Love"
            },
            "native": {
              "lang": "ja",
              "other": "First Love",
              "otherLang": "en",
              "title": "初恋"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "First Love",
              "otherLang": "en",
              "title": "Hatsukoi"
            }
          }
        },
        {
          "colour": "#d9a441",
          "id": 100104,
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2013",
                "wide": "2013"
              }
            },
            {
              "icon": "variantFilmStrip",
              "text": {
                "phone": "",
                "wide": "Live action"
              }
            }
          ],
          "titles": {
            "english": {
              "lang": "en",
              "other": "半沢直樹",
              "otherLang": "ja",
              "title": "Hanzawa Naoki"
            },
            "native": {
              "lang": "ja",
              "other": "Hanzawa Naoki",
              "otherLang": "en",
              "title": "半沢直樹"
            },
            "romanized": {
              "lang": "ja-Latn",
              "other": "Hanzawa Naoki",
              "otherLang": "en",
              "title": "Hanzawa Naoki"
            }
          }
        }
      ],
      "failed": false,
      "icon": null,
      "id": "wall",
      "kind": "wall",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "More in Japanese",
        "wide": "More in Japanese"
      }
    }
  ],
  "slug": "ja",
  "wash": null
}
"""#

    private static let landingNetwork = #"""
{
  "dotMap": null,
  "end": {
    "line": "Try another network next.",
    "title": {
      "phone": "That’s HBO",
      "wide": "That’s HBO"
    }
  },
  "glow": null,
  "ground": "#0e0e10",
  "hero": {
    "chips": [],
    "spotlightFailed": false,
    "chipsHeading": "",
    "crumb": "Networks",
    "crumbHub": "",
    "crumbTarget": {
      "kind": "network",
      "slug": null
    },
    "facts": [],
    "line": {
      "phone": "Prestige drama since The Sopranos.",
      "wide": "Prestige drama since The Sopranos. Most of its series are finished stories you can start from the beginning."
    },
    "logo": {
      "ratio": 4,
      "silhouette": true,
      "src": "https://stub.test/img/logo/HBO.svg",
      "keepColours": false
    },
    "meta": [
      {
        "icon": "globe",
        "text": {
          "phone": "United States",
          "wide": "United States"
        }
      },
      {
        "icon": "season",
        "text": {
          "phone": "381 series",
          "wide": "381 series"
        }
      },
      {
        "icon": "calendar",
        "text": {
          "phone": "",
          "wide": "Since 1972"
        }
      }
    ],
    "nativeName": null,
    "scripts": null,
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
      "seasons": "2 seasons",
      "title": "The Last of Us"
    },
    "titleLang": "",
    "title": "HBO"
  },
  "kind": "network",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "network-best",
      "kind": "switch",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100003,
              "poster": "https://stub.test/img/poster/The%20Wire.svg",
              "title": "The Wire",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100034,
              "poster": "https://stub.test/img/poster/Six%20Feet%20Under.svg",
              "title": "Six Feet Under",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100032,
              "poster": "https://stub.test/img/poster/Deadwood.svg",
              "title": "Deadwood",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100109,
              "poster": "https://stub.test/img/poster/True%20Blood.svg",
              "title": "True Blood",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100033,
              "poster": "https://stub.test/img/poster/Game%20of%20Thrones.svg",
              "title": "Game of Thrones",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100035,
              "poster": "https://stub.test/img/poster/Succession.svg",
              "title": "Succession",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100058,
              "poster": "https://stub.test/img/poster/True%20Detective.svg",
              "title": "True Detective",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100014,
              "poster": "https://stub.test/img/poster/Barry.svg",
              "title": "Barry",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100108,
              "poster": "https://stub.test/img/poster/The%20Deuce.svg",
              "title": "The Deuce",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100111,
              "poster": "https://stub.test/img/poster/Treme.svg",
              "title": "Treme",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100110,
              "poster": "https://stub.test/img/poster/Enlightened.svg",
              "title": "Enlightened",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100019,
              "poster": "https://stub.test/img/poster/The%20Penguin.svg",
              "title": "The Penguin",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100030,
              "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
              "title": "Mare of Easttown",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100011,
              "poster": "https://stub.test/img/poster/Task.svg",
              "title": "Task",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100036,
              "poster": "https://stub.test/img/poster/The%20White%20Lotus.svg",
              "title": "The White Lotus",
              "year": "",
              "runtime": ""
            }
          ]
        }
      ],
      "title": {
        "phone": "The best of HBO",
        "wide": "The best of HBO"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "network-running",
      "kind": "row",
      "landscape": [],
      "neverRepeat": {
        "candidates": [
          {
            "id": 100019,
            "poster": "https://stub.test/img/poster/The%20Penguin.svg",
            "title": "The Penguin",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100112,
            "poster": "https://stub.test/img/poster/The%20Pitt.svg",
            "title": "The Pitt",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100011,
            "poster": "https://stub.test/img/poster/Task.svg",
            "title": "Task",
            "year": "",
            "runtime": ""
          }
        ],
        "drops": [
          {
            "ids": [
              100002,
              100003,
              100034,
              100032,
              100109
            ],
            "switch": "network-best",
            "tab": "before-2010"
          },
          {
            "ids": [
              100031,
              100033,
              100035,
              100058,
              100014,
              100108,
              100111,
              100110
            ],
            "switch": "network-best",
            "tab": "2010s"
          },
          {
            "ids": [
              100112,
              100019,
              100030,
              100011,
              100036
            ],
            "switch": "network-best",
            "tab": "2020s"
          }
        ],
        "limit": 20
      },
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100019,
          "poster": "https://stub.test/img/poster/The%20Penguin.svg",
          "title": "The Penguin",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100112,
          "poster": "https://stub.test/img/poster/The%20Pitt.svg",
          "title": "The Pitt",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100011,
          "poster": "https://stub.test/img/poster/Task.svg",
          "title": "Task",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Still running",
        "wide": "Still running"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": "variantFilmStrip",
      "id": "network-originals",
      "kind": "row",
      "landscape": [],
      "neverRepeat": {
        "candidates": [
          {
            "id": 100002,
            "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
            "title": "The Sopranos",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100003,
            "poster": "https://stub.test/img/poster/The%20Wire.svg",
            "title": "The Wire",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100034,
            "poster": "https://stub.test/img/poster/Six%20Feet%20Under.svg",
            "title": "Six Feet Under",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100032,
            "poster": "https://stub.test/img/poster/Deadwood.svg",
            "title": "Deadwood",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100035,
            "poster": "https://stub.test/img/poster/Succession.svg",
            "title": "Succession",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100014,
            "poster": "https://stub.test/img/poster/Barry.svg",
            "title": "Barry",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100031,
            "poster": "https://stub.test/img/poster/Chernobyl.svg",
            "title": "Chernobyl",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100030,
            "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
            "title": "Mare of Easttown",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100036,
            "poster": "https://stub.test/img/poster/The%20White%20Lotus.svg",
            "title": "The White Lotus",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100109,
            "poster": "https://stub.test/img/poster/True%20Blood.svg",
            "title": "True Blood",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100108,
            "poster": "https://stub.test/img/poster/The%20Deuce.svg",
            "title": "The Deuce",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100111,
            "poster": "https://stub.test/img/poster/Treme.svg",
            "title": "Treme",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100110,
            "poster": "https://stub.test/img/poster/Enlightened.svg",
            "title": "Enlightened",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100011,
            "poster": "https://stub.test/img/poster/Task.svg",
            "title": "Task",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100058,
            "poster": "https://stub.test/img/poster/True%20Detective.svg",
            "title": "True Detective",
            "year": "",
            "runtime": ""
          },
          {
            "id": 100019,
            "poster": "https://stub.test/img/poster/The%20Penguin.svg",
            "title": "The Penguin",
            "year": "",
            "runtime": ""
          }
        ],
        "drops": [
          {
            "ids": [
              100002,
              100003,
              100034,
              100032,
              100109,
              100019,
              100112,
              100011
            ],
            "switch": "network-best",
            "tab": "before-2010"
          },
          {
            "ids": [
              100031,
              100033,
              100035,
              100058,
              100014,
              100108,
              100111,
              100110,
              100019,
              100112,
              100011
            ],
            "switch": "network-best",
            "tab": "2010s"
          },
          {
            "ids": [
              100112,
              100019,
              100030,
              100011,
              100036
            ],
            "switch": "network-best",
            "tab": "2020s"
          }
        ],
        "limit": 20
      },
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100035,
          "poster": "https://stub.test/img/poster/Succession.svg",
          "title": "Succession",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100014,
          "poster": "https://stub.test/img/poster/Barry.svg",
          "title": "Barry",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100031,
          "poster": "https://stub.test/img/poster/Chernobyl.svg",
          "title": "Chernobyl",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100030,
          "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
          "title": "Mare of Easttown",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100036,
          "poster": "https://stub.test/img/poster/The%20White%20Lotus.svg",
          "title": "The White Lotus",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100108,
          "poster": "https://stub.test/img/poster/The%20Deuce.svg",
          "title": "The Deuce",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100111,
          "poster": "https://stub.test/img/poster/Treme.svg",
          "title": "Treme",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100110,
          "poster": "https://stub.test/img/poster/Enlightened.svg",
          "title": "Enlightened",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100058,
          "poster": "https://stub.test/img/poster/True%20Detective.svg",
          "title": "True Detective",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "First aired on HBO: about 340 of its 381 series",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "HBO originals",
        "wide": "HBO originals"
      }
    }
  ],
  "slug": "hbo",
  "wash": {
    "colour": "#ffffff",
    "fade": 72,
    "phone": {
      "height": 360,
      "width": 420,
      "x": 10
    },
    "strength": 0.08,
    "wide": {
      "height": 820,
      "width": 1200,
      "x": 8
    }
  }
}
"""#

    private static let landingTheme = #"""
{
  "dotMap": null,
  "end": {
    "line": "Follow another theme next.",
    "title": {
      "phone": "That’s dystopia",
      "wide": "That’s dystopia"
    }
  },
  "glow": null,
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
    "spotlightFailed": false,
    "chipsHeading": "Often tagged with",
    "crumb": "Themes",
    "crumbHub": "",
    "crumbTarget": null,
    "facts": [],
    "line": {
      "phone": "",
      "wide": ""
    },
    "logo": null,
    "meta": [
      {
        "icon": "tag",
        "text": {
          "phone": "Theme",
          "wide": "Theme"
        }
      },
      {
        "icon": "season",
        "text": {
          "phone": "146 series",
          "wide": "146 series"
        }
      },
      {
        "icon": "variantFilmStrip",
        "text": {
          "phone": "",
          "wide": "Mostly Sci-Fi & Fantasy, Drama"
        }
      }
    ],
    "nativeName": null,
    "scripts": null,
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
      "seasons": "7 seasons",
      "title": "Black Mirror"
    },
    "titleLang": "",
    "title": "Dystopia"
  },
  "kind": "theme",
  "sections": [
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "start",
      "kind": "start",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [
        {
          "kicker": "A night",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2022",
                "wide": "2022"
              }
            },
            {
              "icon": "season",
              "text": {
                "phone": "",
                "wide": "10 episodes"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "4h 10m",
                "wide": "4h 10m"
              }
            }
          ],
          "show": {
            "id": 100056,
            "poster": "https://stub.test/img/poster/Cyberpunk%3A%20Edgerunners.svg",
            "title": "Cyberpunk: Edgerunners",
            "year": "2022"
          },
          "why": "10 episodes, 4h 10m in all"
        },
        {
          "kicker": "A weekend",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2017",
                "wide": "2017"
              }
            },
            {
              "icon": "season",
              "text": {
                "phone": "",
                "wide": "10 episodes"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "8h 40m",
                "wide": "8h 40m"
              }
            }
          ],
          "show": {
            "id": 100046,
            "poster": "https://stub.test/img/poster/Electric%20Dreams.svg",
            "title": "Electric Dreams",
            "year": "2017"
          },
          "why": "10 episodes, 8h 40m in all"
        },
        {
          "kicker": "The long haul",
          "meta": [
            {
              "icon": "calendar",
              "text": {
                "phone": "2017",
                "wide": "2017"
              }
            },
            {
              "icon": "season",
              "text": {
                "phone": "",
                "wide": "66 episodes"
              }
            },
            {
              "icon": "clock",
              "text": {
                "phone": "60h 30m",
                "wide": "60h 30m"
              }
            }
          ],
          "show": {
            "id": 100093,
            "poster": "https://stub.test/img/poster/The%20Handmaid's%20Tale.svg",
            "title": "The Handmaid's Tale",
            "year": "2017"
          },
          "why": "66 episodes, 60h 30m in all"
        }
      ],
      "ranked": [],
      "shows": [],
      "subtitle": "",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "Where to start",
        "wide": "Where to start"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": "star",
      "id": "best",
      "kind": "row",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
      "picks": [],
      "ranked": [],
      "shows": [
        {
          "id": 100096,
          "poster": "https://stub.test/img/poster/Attack%20on%20Titan.svg",
          "title": "Attack on Titan",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100053,
          "poster": "https://stub.test/img/poster/Silo.svg",
          "title": "Silo",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100055,
          "poster": "https://stub.test/img/poster/Pluribus.svg",
          "title": "Pluribus",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100052,
          "poster": "https://stub.test/img/poster/For%20All%20Mankind.svg",
          "title": "For All Mankind",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100097,
          "poster": "https://stub.test/img/poster/Alice%20in%20Borderland.svg",
          "title": "Alice in Borderland",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100095,
          "poster": "https://stub.test/img/poster/The%20Man%20in%20the%20High%20Castle.svg",
          "title": "The Man in the High Castle",
          "year": "",
          "runtime": ""
        },
        {
          "id": 100094,
          "poster": "https://stub.test/img/poster/Snowpiercer.svg",
          "title": "Snowpiercer",
          "year": "",
          "runtime": ""
        }
      ],
      "subtitle": "Highest rated, 300+ votes",
      "switchLabel": "",
      "tabs": [],
      "title": {
        "phone": "The best dystopias",
        "wide": "The best dystopias"
      }
    },
    {
      "cards": [],
      "failed": false,
      "icon": null,
      "id": "next",
      "kind": "switch",
      "landscape": [],
      "neverRepeat": null,
      "nextCursor": null,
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100001,
              "poster": "https://stub.test/img/poster/Better%20Call%20Saul.svg",
              "title": "Better Call Saul",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100102,
              "poster": "https://stub.test/img/poster/One%20Piece.svg",
              "title": "One Piece",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100112,
              "poster": "https://stub.test/img/poster/The%20Pitt.svg",
              "title": "The Pitt",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100031,
              "poster": "https://stub.test/img/poster/Chernobyl.svg",
              "title": "Chernobyl",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100070,
              "poster": "https://stub.test/img/poster/Crash%20Landing%20on%20You.svg",
              "title": "Crash Landing on You",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100029,
              "poster": "https://stub.test/img/poster/Sherlock.svg",
              "title": "Sherlock",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100107,
              "poster": "https://stub.test/img/poster/The%20Last%20of%20Us.svg",
              "title": "The Last of Us",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100006,
              "poster": "https://stub.test/img/poster/The%20Rookie.svg",
              "title": "The Rookie",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100065,
              "poster": "https://stub.test/img/poster/Only%20Murders%20in%20the%20Building.svg",
              "title": "Only Murders in the Building",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100054,
              "poster": "https://stub.test/img/poster/Severance.svg",
              "title": "Severance",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100072,
              "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
              "title": "Guardian: The Lonely and Great God",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100115,
              "poster": "https://stub.test/img/poster/Fargo.svg",
              "title": "Fargo",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100073,
              "poster": "https://stub.test/img/poster/Kingdom.svg",
              "title": "Kingdom",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100027,
              "poster": "https://stub.test/img/poster/Money%20Heist.svg",
              "title": "Money Heist",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100084,
              "poster": "https://stub.test/img/poster/Shameless.svg",
              "title": "Shameless",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100034,
              "poster": "https://stub.test/img/poster/Six%20Feet%20Under.svg",
              "title": "Six Feet Under",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100079,
              "poster": "https://stub.test/img/poster/Borgen.svg",
              "title": "Borgen",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100092,
              "poster": "https://stub.test/img/poster/Loki.svg",
              "title": "Loki",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100071,
              "poster": "https://stub.test/img/poster/Reply%201988.svg",
              "title": "Reply 1988",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100116,
              "poster": "https://stub.test/img/poster/The%20Office.svg",
              "title": "The Office",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100003,
              "poster": "https://stub.test/img/poster/The%20Wire.svg",
              "title": "The Wire",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100074,
              "poster": "https://stub.test/img/poster/The%20Glory.svg",
              "title": "The Glory",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100077,
              "poster": "https://stub.test/img/poster/Extraordinary%20Attorney%20Woo.svg",
              "title": "Extraordinary Attorney Woo",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100038,
              "poster": "https://stub.test/img/poster/The%20Boys.svg",
              "title": "The Boys",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100023,
              "poster": "https://stub.test/img/poster/Dark.svg",
              "title": "Dark",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100072,
              "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
              "title": "Guardian: The Lonely and Great God",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100084,
              "poster": "https://stub.test/img/poster/Shameless.svg",
              "title": "Shameless",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100040,
              "poster": "https://stub.test/img/poster/Fleabag.svg",
              "title": "Fleabag",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100008,
              "poster": "https://stub.test/img/poster/Slow%20Horses.svg",
              "title": "Slow Horses",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100030,
              "poster": "https://stub.test/img/poster/Mare%20of%20Easttown.svg",
              "title": "Mare of Easttown",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100047,
              "poster": "https://stub.test/img/poster/After%20Life.svg",
              "title": "After Life",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100012,
              "poster": "https://stub.test/img/poster/MobLand.svg",
              "title": "MobLand",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100007,
              "poster": "https://stub.test/img/poster/Line%20of%20Duty.svg",
              "title": "Line of Duty",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100080,
              "poster": "https://stub.test/img/poster/The%20Killing.svg",
              "title": "The Killing",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100051,
              "poster": "https://stub.test/img/poster/11.22.63.svg",
              "title": "11.22.63",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100118,
              "poster": "https://stub.test/img/poster/Archer.svg",
              "title": "Archer",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100008,
              "poster": "https://stub.test/img/poster/Slow%20Horses.svg",
              "title": "Slow Horses",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100079,
              "poster": "https://stub.test/img/poster/Borgen.svg",
              "title": "Borgen",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100088,
              "poster": "https://stub.test/img/poster/The%20Morning%20Show.svg",
              "title": "The Morning Show",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100087,
              "poster": "https://stub.test/img/poster/Billions.svg",
              "title": "Billions",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100009,
              "poster": "https://stub.test/img/poster/The%20Night%20Manager.svg",
              "title": "The Night Manager",
              "year": "",
              "runtime": ""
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
              "year": "",
              "runtime": ""
            },
            {
              "id": 100005,
              "poster": "https://stub.test/img/poster/Monster.svg",
              "title": "Monster",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100037,
              "poster": "https://stub.test/img/poster/Stranger%20Things.svg",
              "title": "Stranger Things",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100100,
              "poster": "https://stub.test/img/poster/Death%20Note.svg",
              "title": "Death Note",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100002,
              "poster": "https://stub.test/img/poster/The%20Sopranos.svg",
              "title": "The Sopranos",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100070,
              "poster": "https://stub.test/img/poster/Crash%20Landing%20on%20You.svg",
              "title": "Crash Landing on You",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100019,
              "poster": "https://stub.test/img/poster/The%20Penguin.svg",
              "title": "The Penguin",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100117,
              "poster": "https://stub.test/img/poster/Malcolm%20in%20the%20Middle.svg",
              "title": "Malcolm in the Middle",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100035,
              "poster": "https://stub.test/img/poster/Succession.svg",
              "title": "Succession",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100072,
              "poster": "https://stub.test/img/poster/Guardian%3A%20The%20Lonely%20and%20Great%20God.svg",
              "title": "Guardian: The Lonely and Great God",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100027,
              "poster": "https://stub.test/img/poster/Money%20Heist.svg",
              "title": "Money Heist",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100064,
              "poster": "https://stub.test/img/poster/Brooklyn%20Nine-Nine.svg",
              "title": "Brooklyn Nine-Nine",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100084,
              "poster": "https://stub.test/img/poster/Shameless.svg",
              "title": "Shameless",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100013,
              "poster": "https://stub.test/img/poster/Dexter%3A%20Resurrection.svg",
              "title": "Dexter: Resurrection",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100083,
              "poster": "https://stub.test/img/poster/Reacher.svg",
              "title": "Reacher",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100047,
              "poster": "https://stub.test/img/poster/After%20Life.svg",
              "title": "After Life",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100114,
              "poster": "https://stub.test/img/poster/The%20Bear.svg",
              "title": "The Bear",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100118,
              "poster": "https://stub.test/img/poster/Archer.svg",
              "title": "Archer",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100113,
              "poster": "https://stub.test/img/poster/Paradise.svg",
              "title": "Paradise",
              "year": "",
              "runtime": ""
            },
            {
              "id": 100060,
              "poster": "https://stub.test/img/poster/The%20Fall.svg",
              "title": "The Fall",
              "year": "",
              "runtime": ""
            }
          ]
        }
      ],
      "title": {
        "phone": "Next door to dystopia",
        "wide": "Next door to dystopia"
      }
    }
  ],
  "slug": "dystopia",
  "wash": null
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
  "ground": "#121718",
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
  "ground": "#121718",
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
  "ground": "#121718",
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
  "ground": "#121718",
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
