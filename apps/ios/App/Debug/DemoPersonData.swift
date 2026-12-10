#if DEMO

/// The person page's demo answers: the App API's contract fixtures as they
/// are (`contract/app/person*`), so the demo, the snapshots and the UI test
/// draw what the server answers. James Degus (1721838) is the sparse person;
/// any other id answers Bryan Cranston's. Generated from the fixtures;
/// regenerate rather than edit.
nonisolated enum DemoPersonData {
    /// James Degus, the sparse person.
    static let degusID = 1_721_838
    /// Not a real person: the demo's Bryan Cranston with Wikidata down.
    static let wikidataDownID = 17_420

    static let cranston = #"""
{
  "awards": {
    "cards": [
      {
        "count": 7,
        "detail": "Breaking Bad, The Studio, All the Way",
        "label": "Primetime Emmys"
      },
      {
        "count": 5,
        "detail": "Breaking Bad, All the Way, Argo",
        "label": "Actor Awards"
      },
      {
        "count": 2,
        "detail": "All the Way, Network",
        "label": "Tony Awards"
      },
      {
        "count": 1,
        "detail": "Breaking Bad",
        "label": "Golden Globe"
      }
    ],
    "more": "All 87",
    "state": "ok"
  },
  "biography": "Bryan Lee Cranston (born March 7, 1956) is an American actor. After taking minor roles in television, he established himself as a leading actor in both comedic and dramatic works on stage and screen. Cranston first gained prominence playing Hal in the Fox sitcom Malcolm in the Middle (2000–2006). He gained stardom for his dramatic leading role playing Walter White in the AMC crime drama series Breaking Bad (2008–2013). He co-developed and appeared in the crime drama series Sneaky Pete (2015–2019), and has also starred in the drama series Your Honor (2020–2023). On stage, he earned a Tony Award for Best Actor in a Play for his portrayal of President Lyndon B. Johnson in All the Way (2014), and his second for playing Howard Beale in Network.",
  "career": {
    "all": "All 26",
    "chart": {
      "axis": {
        "phone": [
          {
            "at": 17.391304347826086,
            "label": "1990"
          },
          {
            "at": 60.86956521739131,
            "label": "2010"
          }
        ],
        "wide": [
          {
            "at": 17.391304347826086,
            "label": "1990"
          },
          {
            "at": 39.130434782608695,
            "label": "2000"
          },
          {
            "at": 60.86956521739131,
            "label": "2010"
          },
          {
            "at": 82.6086956521739,
            "label": "2020"
          }
        ]
      },
      "grid": [
        17.391304347826086,
        39.130434782608695,
        60.86956521739131,
        82.6086956521739
      ],
      "guest": {
        "count": 37,
        "label": "37 guest roles, 1982 to 2022. Show them in Series",
        "ticks": [
          1.0869565217391304,
          7.608695652173912,
          9.782608695652174,
          10.434782608695555,
          11.956521739130435,
          12.608695652173814,
          16.304347826086957,
          16.956521739130334,
          18.478260869565215,
          19.130434782608596,
          20.652173913043477,
          22.82608695652174,
          27.173913043478258,
          27.82608695652164,
          29.34782608695652,
          29.999999999999897,
          30.652173913043278,
          31.521739130434785,
          33.69565217391305,
          34.347826086956424,
          34.99999999999981,
          35.869565217391305,
          36.52173913043469,
          37.173913043478066,
          37.82608695652194,
          38.04347826086956,
          38.69565217391295,
          40.21739130434783,
          51.08695652173913,
          66.30434782608695,
          66.95652173913032,
          68.47826086956522,
          77.17391304347827,
          81.52173913043478,
          83.69565217391303,
          84.34782608695642,
          88.04347826086956
        ],
        "years": "1982–2022"
      },
      "key": true,
      "marker": {
        "at": 97.52829064919584,
        "died": false,
        "label": "Today"
      },
      "rows": [
        {
          "bar": {
            "end": 34.78260869565217,
            "start": 26.08695652173913
          },
          "episodes": "7 episodes",
          "id": 1400,
          "label": "Seinfeld: Tim Whatley, 7 episodes, 1994–1997",
          "name": "Seinfeld",
          "role": "Tim Whatley",
          "runs": [
            {
              "end": 34.78260869565217,
              "start": 26.08695652173913
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "1994–1997"
        },
        {
          "bar": {
            "end": 54.347826086956516,
            "start": 39.130434782608695
          },
          "episodes": "151 episodes",
          "id": 2004,
          "label": "Malcolm in the Middle: Hal, 151 episodes, 2000–2006",
          "name": "Malcolm in the Middle",
          "role": "Hal",
          "runs": [
            {
              "end": 54.347826086956516,
              "start": 39.130434782608695
            }
          ],
          "voice": false,
          "weight": 3,
          "years": "2000–2006"
        },
        {
          "bar": {
            "end": 69.56521739130434,
            "start": 56.52173913043478
          },
          "episodes": "62 episodes",
          "id": 1396,
          "label": "Breaking Bad: Walter White, 62 episodes, 2008–2013",
          "name": "Breaking Bad",
          "role": "Walter White",
          "runs": [
            {
              "end": 69.56521739130434,
              "start": 56.52173913043478
            }
          ],
          "voice": false,
          "weight": 3,
          "years": "2008–2013"
        },
        {
          "bar": {
            "end": 82.6086956521739,
            "start": 71.73913043478261
          },
          "episodes": "44 episodes",
          "id": 9100007,
          "label": "SuperMansion: Titanium Rex (voice), 44 episodes, 2015–2019",
          "name": "SuperMansion",
          "role": "Titanium Rex (voice)",
          "runs": [
            {
              "end": 82.6086956521739,
              "start": 71.73913043478261
            }
          ],
          "voice": true,
          "weight": 3,
          "years": "2015–2019"
        },
        {
          "bar": {
            "end": 78.26086956521739,
            "start": 71.73913043478261
          },
          "episodes": "10 episodes",
          "id": 9100006,
          "label": "Sneaky Pete: Vince, 10 episodes, 2015–2017",
          "name": "Sneaky Pete",
          "role": "Vince",
          "runs": [
            {
              "end": 73.91304347826086,
              "start": 71.73913043478261
            },
            {
              "end": 78.26086956521739,
              "start": 76.08695652173914
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "2015–2017"
        },
        {
          "bar": {
            "end": 91.30434782608695,
            "start": 82.6086956521739
          },
          "episodes": "20 episodes",
          "id": 103768,
          "label": "Your Honor: Michael Desiato, 20 episodes, 2020–2023",
          "name": "Your Honor",
          "role": "Michael Desiato",
          "runs": [
            {
              "end": 86.95652173913044,
              "start": 82.6086956521739
            },
            {
              "end": 91.30434782608695,
              "start": 89.13043478260869
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "2020–2023"
        },
        {
          "bar": {
            "end": 89.13043478260869,
            "start": 86.95652173913044
          },
          "episodes": "2 episodes",
          "id": 60059,
          "label": "Better Call Saul: Walter White, 2 episodes, 2022",
          "name": "Better Call Saul",
          "role": "Walter White",
          "runs": [
            {
              "end": 89.13043478260869,
              "start": 86.95652173913044
            }
          ],
          "voice": false,
          "weight": 1,
          "years": "2022"
        },
        {
          "bar": {
            "end": 95.65217391304348,
            "start": 93.47826086956522
          },
          "episodes": "3 episodes",
          "id": 247767,
          "label": "The Studio: Griffin Mill, 3 episodes, 2025",
          "name": "The Studio",
          "role": "Griffin Mill",
          "runs": [
            {
              "end": 95.65217391304348,
              "start": 93.47826086956522
            }
          ],
          "voice": false,
          "weight": 1,
          "years": "2025"
        },
        {
          "bar": {
            "end": 97.82608695652173,
            "start": 95.65217391304348
          },
          "episodes": "4 episodes",
          "id": 9100003,
          "label": "Life’s Still Unfair: Hal, 4 episodes, 2026",
          "name": "Life’s Still Unfair",
          "role": "Hal",
          "runs": [
            {
              "end": 97.82608695652173,
              "start": 95.65217391304348
            }
          ],
          "voice": false,
          "weight": 1,
          "years": "2026"
        }
      ],
      "upcoming": [
        {
          "bar": {
            "end": 100,
            "start": 97.82608695652173
          },
          "date": "No date yet",
          "id": 9100001,
          "label": "Tightrope!: Executive producer, In development, No date yet",
          "name": "Tightrope!",
          "role": "Executive producer",
          "when": "In development"
        }
      ]
    },
    "state": "ok"
  },
  "collaborators": {
    "people": [
      {
        "id": 9300001,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_gilligan.jpg",
        "label": "Vince Gilligan, Creator, 3 series, 65 episodes",
        "name": "Vince Gilligan",
        "role": "Creator"
      },
      {
        "id": 9300003,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pp_c_kaczmarek.jpg",
        "label": "Jane Kaczmarek, Actor, 2 series, 155 episodes",
        "name": "Jane Kaczmarek",
        "role": "Lois"
      },
      {
        "id": 9300004,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_paul.jpg",
        "label": "Aaron Paul, Actor, 2 series, 64 episodes",
        "name": "Aaron Paul",
        "role": "Jesse Pinkman"
      },
      {
        "id": 9300006,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pp_c_odenkirk.jpg",
        "label": "Bob Odenkirk, Actor, 2 series, 45 episodes",
        "name": "Bob Odenkirk",
        "role": "Saul Goodman"
      },
      {
        "id": 9300002,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_muniz.jpg",
        "label": "Frankie Muniz, Actor, 2 series, 155 episodes",
        "name": "Frankie Muniz",
        "role": "Malcolm"
      },
      {
        "id": 9300008,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_esposito.jpg",
        "label": "Giancarlo Esposito, Actor, 2 series, 30 episodes",
        "name": "Giancarlo Esposito",
        "role": "Gus Fring"
      }
    ],
    "state": "ok"
  },
  "facts": [
    {
      "icon": "calendar",
      "text": "Born Mar 7, 1956 (age 70)"
    },
    {
      "icon": "pin",
      "text": "Hollywood, Los Angeles"
    },
    {
      "icon": "briefcase",
      "text": "Actor, director, producer"
    }
  ],
  "family": {
    "awards": "7 Emmys, 2 Tonys, 1 Golden Globe",
    "children": {
      "label": "Daughter",
      "people": [
        {
          "id": null,
          "name": "Taylor Dearden"
        }
      ]
    },
    "spouse": {
      "person": {
        "id": null,
        "name": "Robin Dearden"
      },
      "years": " since 1989"
    }
  },
  "id": 17419,
  "image": "https://image.tmdb.org/t/p/w600_and_h900_bestv2/pp_profile.jpg",
  "knownFor": {
    "items": [
      {
        "id": 1396,
        "kind": "series",
        "label": "Breaking Bad, Walter White, 62 episodes",
        "line1": "Walter White",
        "line2": "62 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_bb.jpg",
        "title": "Breaking Bad"
      },
      {
        "id": 2004,
        "kind": "series",
        "label": "Malcolm in the Middle, Hal, 151 episodes",
        "line1": "Hal",
        "line2": "151 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_malcolm.jpg",
        "title": "Malcolm in the Middle"
      },
      {
        "id": 103768,
        "kind": "series",
        "label": "Your Honor, Michael Desiato, 20 episodes",
        "line1": "Michael Desiato",
        "line2": "20 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_yh.jpg",
        "title": "Your Honor"
      },
      {
        "id": 1400,
        "kind": "series",
        "label": "Seinfeld, Tim Whatley, 7 episodes",
        "line1": "Tim Whatley",
        "line2": "7 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_seinfeld.jpg",
        "title": "Seinfeld"
      },
      {
        "id": 9100002,
        "kind": "film",
        "label": "Trumbo, Film, 2015",
        "line1": "Film",
        "line2": "2015",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pq_p_trumbo.jpg",
        "title": "Trumbo"
      }
    ],
    "state": "ok"
  },
  "lifeYears": null,
  "links": {
    "imdb": "https://www.imdb.com/name/nm0186505/",
    "socials": [
      {
        "kind": "instagram",
        "label": "Bryan Cranston on Instagram",
        "url": "https://www.instagram.com/bryancranston/"
      },
      {
        "kind": "x",
        "label": "Bryan Cranston on X",
        "url": "https://x.com/BryanCranston"
      },
      {
        "kind": "tiktok",
        "label": "Bryan Cranston on TikTok",
        "url": "https://www.tiktok.com/@bryancranston"
      }
    ]
  },
  "name": "Bryan Cranston",
  "nameFit": 4.88,
  "path": "/person/17419/bryan-cranston",
  "series": {
    "filters": [
      {
        "count": 67,
        "fold": "all",
        "id": "all",
        "label": "All",
        "showAll": "Show all 67 series"
      },
      {
        "count": 26,
        "fold": "all",
        "id": "series",
        "label": "Series",
        "showAll": "Show all 26 series"
      },
      {
        "count": 37,
        "fold": "all",
        "id": "guest",
        "label": "Guest roles",
        "showAll": "Show all 37 series"
      },
      {
        "count": 9,
        "fold": "phone",
        "id": "crew",
        "label": "Behind the camera",
        "showAll": "Show all 9 series"
      }
    ],
    "preview": 6,
    "rows": [
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "4 episodes",
        "guest": false,
        "id": 9100003,
        "name": "Malcolm in the Middle: Life’s Still Unfair",
        "role": "Hal",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2026"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "3 episodes",
        "guest": false,
        "id": 247767,
        "name": "The Studio",
        "role": "Griffin Mill",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2025"
      },
      {
        "behind": true,
        "crew": "Directed 1 episode",
        "crewOnly": false,
        "episodes": "20 episodes",
        "guest": false,
        "id": 103768,
        "name": "Your Honor",
        "role": "Michael Desiato",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2020–2023"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 60059,
        "name": "Better Call Saul",
        "role": "Walter White",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2022"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100030,
        "name": "America’s Game: The Super Bowl Champions",
        "role": "Narrator",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2022"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100031,
        "name": "Home Movie: The Princess Bride",
        "role": "Count Rugen",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2020"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100032,
        "name": "The Stand",
        "role": "The President (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2020"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 60694,
        "name": "Last Week Tonight",
        "role": "Richard Sackler",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2019"
      },
      {
        "behind": true,
        "crew": "Created",
        "crewOnly": false,
        "episodes": "44 episodes",
        "guest": false,
        "id": 9100007,
        "name": "SuperMansion",
        "role": "Titanium Rex (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2015–2019"
      },
      {
        "behind": true,
        "crew": "Created, wrote 2 episodes",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 9100004,
        "name": "The Dangerous Book for Boys",
        "role": "Creator, Writer",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2018"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100005,
        "name": "Philip K. Dick’s Electric Dreams",
        "role": "Silas Herrick",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2017"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 4546,
        "name": "Curb Your Enthusiasm",
        "role": "Dr. Templeton",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2017"
      },
      {
        "behind": true,
        "crew": "Created, directed 1 episode",
        "crewOnly": false,
        "episodes": "10 episodes",
        "guest": false,
        "id": 9100006,
        "name": "Sneaky Pete",
        "role": "Vince",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2015–2017"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "17 episodes",
        "guest": false,
        "id": 9100008,
        "name": "Big History",
        "role": "Narrator",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2013"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100033,
        "name": "The Cleveland Show",
        "role": "Dr. Fist (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2013"
      },
      {
        "behind": true,
        "crew": "Directed 3 episodes",
        "crewOnly": false,
        "episodes": "62 episodes",
        "guest": false,
        "id": 1396,
        "name": "Breaking Bad",
        "role": "Walter White",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2008–2013"
      },
      {
        "behind": true,
        "crew": "Directed 2 episodes",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 1421,
        "name": "Modern Family",
        "role": "Director",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2012"
      },
      {
        "behind": true,
        "crew": "Directed 1 episode",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 2316,
        "name": "The Office",
        "role": "Director",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 10283,
        "name": "Archer",
        "role": "Commander Tony Drake (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 456,
        "name": "The Simpsons",
        "role": "Various roles (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 4608,
        "name": "30 Rock",
        "role": "Ron",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "5 episodes",
        "guest": false,
        "id": 9100009,
        "name": "Breaking Bad: Original Minisodes",
        "role": "Walter White",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2009"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "4 episodes",
        "guest": false,
        "id": 9100010,
        "name": "Fallen",
        "role": "Lucifer",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2007"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "9 episodes",
        "guest": false,
        "id": 1434,
        "name": "Family Guy",
        "role": "Bert and others (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2006"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "3 episodes",
        "guest": false,
        "id": 1100,
        "name": "How I Met Your Mother",
        "role": "Hammond Druthers",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2006"
      },
      {
        "behind": true,
        "crew": "Directed 1 episode",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 9100011,
        "name": "Big Day",
        "role": "Director",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2006"
      },
      {
        "behind": true,
        "crew": "Directed 7 episodes",
        "crewOnly": false,
        "episodes": "151 episodes",
        "guest": false,
        "id": 2004,
        "name": "Malcolm in the Middle",
        "role": "Hal",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2000–2006"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100034,
        "name": "American Dad!",
        "role": "Various roles (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2005"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "5 episodes",
        "guest": false,
        "id": 9100012,
        "name": "Lilo & Stitch: The Series",
        "role": "Mr. Jameson (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2003"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "8 episodes",
        "guest": false,
        "id": 9100013,
        "name": "Gary & Mike",
        "role": "Mr. Newton and others (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2001"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100035,
        "name": "Clerks",
        "role": "Various roles (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2000"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "4 episodes",
        "guest": false,
        "id": 9100014,
        "name": "The King of Queens",
        "role": "Tim",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1999"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100036,
        "name": "The Pretender",
        "role": "Neil Roberts",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1999"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100037,
        "name": "3rd Rock from the Sun",
        "role": "Neil Diamond impersonator",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1999"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100015,
        "name": "From the Earth to the Moon",
        "role": "Buzz Aldrin",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100016,
        "name": "Brooklyn South",
        "role": "Gordon Denton",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "104 episodes",
        "guest": false,
        "id": 9100017,
        "name": "Pocket Dragon Adventures",
        "role": "Voice",
        "series": true,
        "voice": true,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 4087,
        "name": "The X-Files",
        "role": "Patrick Crump",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100038,
        "name": "Chicago Hope",
        "role": "Jesus",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100039,
        "name": "Working",
        "role": "Larry Prince",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100040,
        "name": "V.I.P.",
        "role": "Colt Arrow",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100042,
        "name": "Babylon 5",
        "role": "Ericsson",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100043,
        "name": "Sabrina, the Teenage Witch",
        "role": "Witch Lawyer",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100044,
        "name": "Goode Behavior",
        "role": "Record Executive",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "7 episodes",
        "guest": false,
        "id": 1400,
        "name": "Seinfeld",
        "role": "Tim Whatley",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1994–1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "65 episodes",
        "guest": false,
        "id": 9100018,
        "name": "Eagle Riders",
        "role": "Joe Thax (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "1996"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "6 episodes",
        "guest": false,
        "id": 9100019,
        "name": "The Louie Show",
        "role": "Curt Sincic",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1996"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100041,
        "name": "Diagnosis: Murder",
        "role": "Various roles",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1996"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100046,
        "name": "Nowhere Man",
        "role": "Norman Wade",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1995"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100047,
        "name": "Brotherly Love",
        "role": "Russell",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1995"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100048,
        "name": "Touched by an Angel",
        "role": "Tom Bryant",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1995"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100049,
        "name": "Walker, Texas Ranger",
        "role": "Hank",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1994"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100050,
        "name": "Viper",
        "role": "Garrett Berlin",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1994"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100051,
        "name": "L.A. Law",
        "role": "James Phillips",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1992"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100053,
        "name": "The Flash",
        "role": "Philip Moses",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1991"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100054,
        "name": "Capital News",
        "role": "Congressman Marple",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1990"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100055,
        "name": "Jake and the Fatman",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1990"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100020,
        "name": "I Know My First Name Is Steven",
        "role": "Officer Dickenson",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1989"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100056,
        "name": "Baywatch",
        "role": "Tom Logan",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1989"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100057,
        "name": "Falcon Crest",
        "role": "Martin Randall",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1989"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "9 episodes",
        "guest": false,
        "id": 9100021,
        "name": "Raising Miranda",
        "role": "Main cast",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1988"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100052,
        "name": "Matlock",
        "role": "Various roles",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1987"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100058,
        "name": "Hill Street Blues",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1987"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100045,
        "name": "Murder, She Wrote",
        "role": "Various roles",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1986"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100059,
        "name": "Airwolf",
        "role": "Robert Hollis",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1986"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100060,
        "name": "Cover Up",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1985"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100061,
        "name": "CHiPs",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1982"
      }
    ],
    "self": {
      "count": 46,
      "label": "As himself",
      "summary": "46 talk shows, award shows and documentaries"
    },
    "state": "ok",
    "upcoming": [
      {
        "behind": true,
        "crew": "Executive producer",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 9100001,
        "name": "Tightrope!",
        "role": "Executive Producer",
        "series": false,
        "voice": false,
        "when": "In development",
        "years": "No date yet"
      }
    ]
  }
}
"""#

    static let degus = #"""
{
  "awards": {
    "cards": [],
    "more": null,
    "state": "absent"
  },
  "biography": "",
  "career": {
    "all": null,
    "chart": {
      "axis": {
        "phone": [
          {
            "at": 10,
            "label": "2010"
          }
        ],
        "wide": [
          {
            "at": 10,
            "label": "2010"
          },
          {
            "at": 60,
            "label": "2020"
          }
        ]
      },
      "grid": [
        10,
        60
      ],
      "guest": null,
      "key": true,
      "marker": {
        "at": 94.31506849315042,
        "died": false,
        "label": "Today"
      },
      "rows": [
        {
          "bar": {
            "end": 30,
            "start": 0
          },
          "episodes": "31 episodes",
          "id": 1396,
          "label": "Breaking Bad: Stand in, 31 episodes, 2008–2013",
          "name": "Breaking Bad",
          "role": "Stand in",
          "runs": [
            {
              "end": 30,
              "start": 0
            }
          ],
          "voice": false,
          "weight": 3,
          "years": "2008–2013"
        },
        {
          "bar": {
            "end": 50,
            "start": 35
          },
          "episodes": "9 episodes",
          "id": 60059,
          "label": "Better Call Saul: Stand in, 9 episodes, 2015–2017",
          "name": "Better Call Saul",
          "role": "Stand in",
          "runs": [
            {
              "end": 40,
              "start": 35
            },
            {
              "end": 50,
              "start": 45
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "2015–2017"
        }
      ],
      "upcoming": []
    },
    "state": "ok"
  },
  "collaborators": {
    "people": [],
    "state": "absent"
  },
  "facts": [
    {
      "icon": "briefcase",
      "text": "Crew"
    }
  ],
  "family": {
    "awards": null,
    "children": null,
    "spouse": null
  },
  "id": 1721838,
  "image": "",
  "knownFor": {
    "items": [],
    "state": "absent"
  },
  "lifeYears": null,
  "links": {
    "imdb": "https://www.imdb.com/name/nm2391834/",
    "socials": []
  },
  "name": "James Degus",
  "nameFit": null,
  "path": "/person/1721838/james-degus",
  "series": {
    "filters": [
      {
        "count": 2,
        "fold": "none",
        "id": "all",
        "label": "All",
        "showAll": "Show all 2 series"
      },
      {
        "count": 2,
        "fold": "none",
        "id": "crew",
        "label": "Behind the camera",
        "showAll": "Show all 2 series"
      }
    ],
    "preview": 6,
    "rows": [
      {
        "behind": true,
        "crew": "Stand in",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 60059,
        "name": "Better Call Saul",
        "role": "Stand In",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2015–2017"
      },
      {
        "behind": true,
        "crew": "Stand in",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 1396,
        "name": "Breaking Bad",
        "role": "Stand In",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2008–2013"
      }
    ],
    "self": null,
    "state": "ok",
    "upcoming": []
  }
}
"""#

    static let wikidataDown = #"""
{
  "awards": {
    "cards": [],
    "more": null,
    "state": "failed"
  },
  "biography": "Bryan Lee Cranston (born March 7, 1956) is an American actor. After taking minor roles in television, he established himself as a leading actor in both comedic and dramatic works on stage and screen. Cranston first gained prominence playing Hal in the Fox sitcom Malcolm in the Middle (2000–2006). He gained stardom for his dramatic leading role playing Walter White in the AMC crime drama series Breaking Bad (2008–2013). He co-developed and appeared in the crime drama series Sneaky Pete (2015–2019), and has also starred in the drama series Your Honor (2020–2023). On stage, he earned a Tony Award for Best Actor in a Play for his portrayal of President Lyndon B. Johnson in All the Way (2014), and his second for playing Howard Beale in Network.",
  "career": {
    "all": "All 26",
    "chart": {
      "axis": {
        "phone": [
          {
            "at": 17.391304347826086,
            "label": "1990"
          },
          {
            "at": 60.86956521739131,
            "label": "2010"
          }
        ],
        "wide": [
          {
            "at": 17.391304347826086,
            "label": "1990"
          },
          {
            "at": 39.130434782608695,
            "label": "2000"
          },
          {
            "at": 60.86956521739131,
            "label": "2010"
          },
          {
            "at": 82.6086956521739,
            "label": "2020"
          }
        ]
      },
      "grid": [
        17.391304347826086,
        39.130434782608695,
        60.86956521739131,
        82.6086956521739
      ],
      "guest": {
        "count": 37,
        "label": "37 guest roles, 1982 to 2022. Show them in Series",
        "ticks": [
          1.0869565217391304,
          7.608695652173912,
          9.782608695652174,
          10.434782608695555,
          11.956521739130435,
          12.608695652173814,
          16.304347826086957,
          16.956521739130334,
          18.478260869565215,
          19.130434782608596,
          20.652173913043477,
          22.82608695652174,
          27.173913043478258,
          27.82608695652164,
          29.34782608695652,
          29.999999999999897,
          30.652173913043278,
          31.521739130434785,
          33.69565217391305,
          34.347826086956424,
          34.99999999999981,
          35.869565217391305,
          36.52173913043469,
          37.173913043478066,
          37.82608695652194,
          38.04347826086956,
          38.69565217391295,
          40.21739130434783,
          51.08695652173913,
          66.30434782608695,
          66.95652173913032,
          68.47826086956522,
          77.17391304347827,
          81.52173913043478,
          83.69565217391303,
          84.34782608695642,
          88.04347826086956
        ],
        "years": "1982–2022"
      },
      "key": true,
      "marker": {
        "at": 97.52829064919584,
        "died": false,
        "label": "Today"
      },
      "rows": [
        {
          "bar": {
            "end": 34.78260869565217,
            "start": 26.08695652173913
          },
          "episodes": "7 episodes",
          "id": 1400,
          "label": "Seinfeld: Tim Whatley, 7 episodes, 1994–1997",
          "name": "Seinfeld",
          "role": "Tim Whatley",
          "runs": [
            {
              "end": 34.78260869565217,
              "start": 26.08695652173913
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "1994–1997"
        },
        {
          "bar": {
            "end": 54.347826086956516,
            "start": 39.130434782608695
          },
          "episodes": "151 episodes",
          "id": 2004,
          "label": "Malcolm in the Middle: Hal, 151 episodes, 2000–2006",
          "name": "Malcolm in the Middle",
          "role": "Hal",
          "runs": [
            {
              "end": 54.347826086956516,
              "start": 39.130434782608695
            }
          ],
          "voice": false,
          "weight": 3,
          "years": "2000–2006"
        },
        {
          "bar": {
            "end": 69.56521739130434,
            "start": 56.52173913043478
          },
          "episodes": "62 episodes",
          "id": 1396,
          "label": "Breaking Bad: Walter White, 62 episodes, 2008–2013",
          "name": "Breaking Bad",
          "role": "Walter White",
          "runs": [
            {
              "end": 69.56521739130434,
              "start": 56.52173913043478
            }
          ],
          "voice": false,
          "weight": 3,
          "years": "2008–2013"
        },
        {
          "bar": {
            "end": 82.6086956521739,
            "start": 71.73913043478261
          },
          "episodes": "44 episodes",
          "id": 9100007,
          "label": "SuperMansion: Titanium Rex (voice), 44 episodes, 2015–2019",
          "name": "SuperMansion",
          "role": "Titanium Rex (voice)",
          "runs": [
            {
              "end": 82.6086956521739,
              "start": 71.73913043478261
            }
          ],
          "voice": true,
          "weight": 3,
          "years": "2015–2019"
        },
        {
          "bar": {
            "end": 78.26086956521739,
            "start": 71.73913043478261
          },
          "episodes": "10 episodes",
          "id": 9100006,
          "label": "Sneaky Pete: Vince, 10 episodes, 2015–2017",
          "name": "Sneaky Pete",
          "role": "Vince",
          "runs": [
            {
              "end": 73.91304347826086,
              "start": 71.73913043478261
            },
            {
              "end": 78.26086956521739,
              "start": 76.08695652173914
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "2015–2017"
        },
        {
          "bar": {
            "end": 91.30434782608695,
            "start": 82.6086956521739
          },
          "episodes": "20 episodes",
          "id": 103768,
          "label": "Your Honor: Michael Desiato, 20 episodes, 2020–2023",
          "name": "Your Honor",
          "role": "Michael Desiato",
          "runs": [
            {
              "end": 86.95652173913044,
              "start": 82.6086956521739
            },
            {
              "end": 91.30434782608695,
              "start": 89.13043478260869
            }
          ],
          "voice": false,
          "weight": 2,
          "years": "2020–2023"
        },
        {
          "bar": {
            "end": 89.13043478260869,
            "start": 86.95652173913044
          },
          "episodes": "2 episodes",
          "id": 60059,
          "label": "Better Call Saul: Walter White, 2 episodes, 2022",
          "name": "Better Call Saul",
          "role": "Walter White",
          "runs": [
            {
              "end": 89.13043478260869,
              "start": 86.95652173913044
            }
          ],
          "voice": false,
          "weight": 1,
          "years": "2022"
        },
        {
          "bar": {
            "end": 95.65217391304348,
            "start": 93.47826086956522
          },
          "episodes": "3 episodes",
          "id": 247767,
          "label": "The Studio: Griffin Mill, 3 episodes, 2025",
          "name": "The Studio",
          "role": "Griffin Mill",
          "runs": [
            {
              "end": 95.65217391304348,
              "start": 93.47826086956522
            }
          ],
          "voice": false,
          "weight": 1,
          "years": "2025"
        },
        {
          "bar": {
            "end": 97.82608695652173,
            "start": 95.65217391304348
          },
          "episodes": "4 episodes",
          "id": 9100003,
          "label": "Life’s Still Unfair: Hal, 4 episodes, 2026",
          "name": "Life’s Still Unfair",
          "role": "Hal",
          "runs": [
            {
              "end": 97.82608695652173,
              "start": 95.65217391304348
            }
          ],
          "voice": false,
          "weight": 1,
          "years": "2026"
        }
      ],
      "upcoming": [
        {
          "bar": {
            "end": 100,
            "start": 97.82608695652173
          },
          "date": "No date yet",
          "id": 9100001,
          "label": "Tightrope!: Executive producer, In development, No date yet",
          "name": "Tightrope!",
          "role": "Executive producer",
          "when": "In development"
        }
      ]
    },
    "state": "ok"
  },
  "collaborators": {
    "people": [
      {
        "id": 9300001,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_gilligan.jpg",
        "label": "Vince Gilligan, Creator, 3 series, 65 episodes",
        "name": "Vince Gilligan",
        "role": "Creator"
      },
      {
        "id": 9300003,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pp_c_kaczmarek.jpg",
        "label": "Jane Kaczmarek, Actor, 2 series, 155 episodes",
        "name": "Jane Kaczmarek",
        "role": "Lois"
      },
      {
        "id": 9300004,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_paul.jpg",
        "label": "Aaron Paul, Actor, 2 series, 64 episodes",
        "name": "Aaron Paul",
        "role": "Jesse Pinkman"
      },
      {
        "id": 9300006,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pp_c_odenkirk.jpg",
        "label": "Bob Odenkirk, Actor, 2 series, 45 episodes",
        "name": "Bob Odenkirk",
        "role": "Saul Goodman"
      },
      {
        "id": 9300002,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_muniz.jpg",
        "label": "Frankie Muniz, Actor, 2 series, 155 episodes",
        "name": "Frankie Muniz",
        "role": "Malcolm"
      },
      {
        "id": 9300008,
        "image": "https://image.tmdb.org/t/p/w138_and_h175_face/pq_c_esposito.jpg",
        "label": "Giancarlo Esposito, Actor, 2 series, 30 episodes",
        "name": "Giancarlo Esposito",
        "role": "Gus Fring"
      }
    ],
    "state": "ok"
  },
  "facts": [
    {
      "icon": "calendar",
      "text": "Born Mar 7, 1956 (age 70)"
    },
    {
      "icon": "pin",
      "text": "Hollywood, Los Angeles"
    },
    {
      "icon": "briefcase",
      "text": "Actor, director, producer"
    }
  ],
  "family": {
    "awards": null,
    "children": null,
    "spouse": null
  },
  "id": 17419,
  "image": "https://image.tmdb.org/t/p/w600_and_h900_bestv2/pp_profile.jpg",
  "knownFor": {
    "items": [
      {
        "id": 1396,
        "kind": "series",
        "label": "Breaking Bad, Walter White, 62 episodes",
        "line1": "Walter White",
        "line2": "62 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_bb.jpg",
        "title": "Breaking Bad"
      },
      {
        "id": 2004,
        "kind": "series",
        "label": "Malcolm in the Middle, Hal, 151 episodes",
        "line1": "Hal",
        "line2": "151 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_malcolm.jpg",
        "title": "Malcolm in the Middle"
      },
      {
        "id": 103768,
        "kind": "series",
        "label": "Your Honor, Michael Desiato, 20 episodes",
        "line1": "Michael Desiato",
        "line2": "20 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_yh.jpg",
        "title": "Your Honor"
      },
      {
        "id": 1400,
        "kind": "series",
        "label": "Seinfeld, Tim Whatley, 7 episodes",
        "line1": "Tim Whatley",
        "line2": "7 episodes",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pp_p_seinfeld.jpg",
        "title": "Seinfeld"
      },
      {
        "id": 9100002,
        "kind": "film",
        "label": "Trumbo, Film, 2015",
        "line1": "Film",
        "line2": "2015",
        "poster": "https://image.tmdb.org/t/p/w300_and_h450_bestv2/pq_p_trumbo.jpg",
        "title": "Trumbo"
      }
    ],
    "state": "ok"
  },
  "lifeYears": null,
  "links": {
    "imdb": "https://www.imdb.com/name/nm0186505/",
    "socials": [
      {
        "kind": "instagram",
        "label": "Bryan Cranston on Instagram",
        "url": "https://www.instagram.com/bryancranston/"
      },
      {
        "kind": "x",
        "label": "Bryan Cranston on X",
        "url": "https://x.com/BryanCranston"
      },
      {
        "kind": "tiktok",
        "label": "Bryan Cranston on TikTok",
        "url": "https://www.tiktok.com/@bryancranston"
      }
    ]
  },
  "name": "Bryan Cranston",
  "nameFit": 4.88,
  "path": "/person/17419/bryan-cranston",
  "series": {
    "filters": [
      {
        "count": 67,
        "fold": "all",
        "id": "all",
        "label": "All",
        "showAll": "Show all 67 series"
      },
      {
        "count": 26,
        "fold": "all",
        "id": "series",
        "label": "Series",
        "showAll": "Show all 26 series"
      },
      {
        "count": 37,
        "fold": "all",
        "id": "guest",
        "label": "Guest roles",
        "showAll": "Show all 37 series"
      },
      {
        "count": 9,
        "fold": "phone",
        "id": "crew",
        "label": "Behind the camera",
        "showAll": "Show all 9 series"
      }
    ],
    "preview": 6,
    "rows": [
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "4 episodes",
        "guest": false,
        "id": 9100003,
        "name": "Malcolm in the Middle: Life’s Still Unfair",
        "role": "Hal",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2026"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "3 episodes",
        "guest": false,
        "id": 247767,
        "name": "The Studio",
        "role": "Griffin Mill",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2025"
      },
      {
        "behind": true,
        "crew": "Directed 1 episode",
        "crewOnly": false,
        "episodes": "20 episodes",
        "guest": false,
        "id": 103768,
        "name": "Your Honor",
        "role": "Michael Desiato",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2020–2023"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 60059,
        "name": "Better Call Saul",
        "role": "Walter White",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2022"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100030,
        "name": "America’s Game: The Super Bowl Champions",
        "role": "Narrator",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2022"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100031,
        "name": "Home Movie: The Princess Bride",
        "role": "Count Rugen",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2020"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100032,
        "name": "The Stand",
        "role": "The President (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2020"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 60694,
        "name": "Last Week Tonight",
        "role": "Richard Sackler",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2019"
      },
      {
        "behind": true,
        "crew": "Created",
        "crewOnly": false,
        "episodes": "44 episodes",
        "guest": false,
        "id": 9100007,
        "name": "SuperMansion",
        "role": "Titanium Rex (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2015–2019"
      },
      {
        "behind": true,
        "crew": "Created, wrote 2 episodes",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 9100004,
        "name": "The Dangerous Book for Boys",
        "role": "Creator, Writer",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2018"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100005,
        "name": "Philip K. Dick’s Electric Dreams",
        "role": "Silas Herrick",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2017"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 4546,
        "name": "Curb Your Enthusiasm",
        "role": "Dr. Templeton",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2017"
      },
      {
        "behind": true,
        "crew": "Created, directed 1 episode",
        "crewOnly": false,
        "episodes": "10 episodes",
        "guest": false,
        "id": 9100006,
        "name": "Sneaky Pete",
        "role": "Vince",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2015–2017"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "17 episodes",
        "guest": false,
        "id": 9100008,
        "name": "Big History",
        "role": "Narrator",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2013"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100033,
        "name": "The Cleveland Show",
        "role": "Dr. Fist (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2013"
      },
      {
        "behind": true,
        "crew": "Directed 3 episodes",
        "crewOnly": false,
        "episodes": "62 episodes",
        "guest": false,
        "id": 1396,
        "name": "Breaking Bad",
        "role": "Walter White",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2008–2013"
      },
      {
        "behind": true,
        "crew": "Directed 2 episodes",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 1421,
        "name": "Modern Family",
        "role": "Director",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2012"
      },
      {
        "behind": true,
        "crew": "Directed 1 episode",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 2316,
        "name": "The Office",
        "role": "Director",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 10283,
        "name": "Archer",
        "role": "Commander Tony Drake (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 456,
        "name": "The Simpsons",
        "role": "Various roles (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 4608,
        "name": "30 Rock",
        "role": "Ron",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2012"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "5 episodes",
        "guest": false,
        "id": 9100009,
        "name": "Breaking Bad: Original Minisodes",
        "role": "Walter White",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2009"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "4 episodes",
        "guest": false,
        "id": 9100010,
        "name": "Fallen",
        "role": "Lucifer",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2007"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "9 episodes",
        "guest": false,
        "id": 1434,
        "name": "Family Guy",
        "role": "Bert and others (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2006"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "3 episodes",
        "guest": false,
        "id": 1100,
        "name": "How I Met Your Mother",
        "role": "Hammond Druthers",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2006"
      },
      {
        "behind": true,
        "crew": "Directed 1 episode",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 9100011,
        "name": "Big Day",
        "role": "Director",
        "series": false,
        "voice": false,
        "when": null,
        "years": "2006"
      },
      {
        "behind": true,
        "crew": "Directed 7 episodes",
        "crewOnly": false,
        "episodes": "151 episodes",
        "guest": false,
        "id": 2004,
        "name": "Malcolm in the Middle",
        "role": "Hal",
        "series": true,
        "voice": false,
        "when": null,
        "years": "2000–2006"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100034,
        "name": "American Dad!",
        "role": "Various roles (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2005"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "5 episodes",
        "guest": false,
        "id": 9100012,
        "name": "Lilo & Stitch: The Series",
        "role": "Mr. Jameson (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2003"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "8 episodes",
        "guest": false,
        "id": 9100013,
        "name": "Gary & Mike",
        "role": "Mr. Newton and others (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "2001"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100035,
        "name": "Clerks",
        "role": "Various roles (voice)",
        "series": false,
        "voice": true,
        "when": null,
        "years": "2000"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "4 episodes",
        "guest": false,
        "id": 9100014,
        "name": "The King of Queens",
        "role": "Tim",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1999"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100036,
        "name": "The Pretender",
        "role": "Neil Roberts",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1999"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100037,
        "name": "3rd Rock from the Sun",
        "role": "Neil Diamond impersonator",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1999"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100015,
        "name": "From the Earth to the Moon",
        "role": "Buzz Aldrin",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100016,
        "name": "Brooklyn South",
        "role": "Gordon Denton",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "104 episodes",
        "guest": false,
        "id": 9100017,
        "name": "Pocket Dragon Adventures",
        "role": "Voice",
        "series": true,
        "voice": true,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 4087,
        "name": "The X-Files",
        "role": "Patrick Crump",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100038,
        "name": "Chicago Hope",
        "role": "Jesus",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100039,
        "name": "Working",
        "role": "Larry Prince",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100040,
        "name": "V.I.P.",
        "role": "Colt Arrow",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1998"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100042,
        "name": "Babylon 5",
        "role": "Ericsson",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100043,
        "name": "Sabrina, the Teenage Witch",
        "role": "Witch Lawyer",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100044,
        "name": "Goode Behavior",
        "role": "Record Executive",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "7 episodes",
        "guest": false,
        "id": 1400,
        "name": "Seinfeld",
        "role": "Tim Whatley",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1994–1997"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "65 episodes",
        "guest": false,
        "id": 9100018,
        "name": "Eagle Riders",
        "role": "Joe Thax (voice)",
        "series": true,
        "voice": true,
        "when": null,
        "years": "1996"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "6 episodes",
        "guest": false,
        "id": 9100019,
        "name": "The Louie Show",
        "role": "Curt Sincic",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1996"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100041,
        "name": "Diagnosis: Murder",
        "role": "Various roles",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1996"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100046,
        "name": "Nowhere Man",
        "role": "Norman Wade",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1995"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100047,
        "name": "Brotherly Love",
        "role": "Russell",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1995"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100048,
        "name": "Touched by an Angel",
        "role": "Tom Bryant",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1995"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100049,
        "name": "Walker, Texas Ranger",
        "role": "Hank",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1994"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100050,
        "name": "Viper",
        "role": "Garrett Berlin",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1994"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100051,
        "name": "L.A. Law",
        "role": "James Phillips",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1992"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100053,
        "name": "The Flash",
        "role": "Philip Moses",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1991"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100054,
        "name": "Capital News",
        "role": "Congressman Marple",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1990"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100055,
        "name": "Jake and the Fatman",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1990"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "2 episodes",
        "guest": false,
        "id": 9100020,
        "name": "I Know My First Name Is Steven",
        "role": "Officer Dickenson",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1989"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100056,
        "name": "Baywatch",
        "role": "Tom Logan",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1989"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100057,
        "name": "Falcon Crest",
        "role": "Martin Randall",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1989"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "9 episodes",
        "guest": false,
        "id": 9100021,
        "name": "Raising Miranda",
        "role": "Main cast",
        "series": true,
        "voice": false,
        "when": null,
        "years": "1988"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100052,
        "name": "Matlock",
        "role": "Various roles",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1987"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100058,
        "name": "Hill Street Blues",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1987"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100045,
        "name": "Murder, She Wrote",
        "role": "Various roles",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1986"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100059,
        "name": "Airwolf",
        "role": "Robert Hollis",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1986"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100060,
        "name": "Cover Up",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1985"
      },
      {
        "behind": false,
        "crew": "",
        "crewOnly": false,
        "episodes": "1 episode",
        "guest": true,
        "id": 9100061,
        "name": "CHiPs",
        "role": "Role not listed",
        "series": false,
        "voice": false,
        "when": null,
        "years": "1982"
      }
    ],
    "self": {
      "count": 46,
      "label": "As himself",
      "summary": "46 talk shows, award shows and documentaries"
    },
    "state": "ok",
    "upcoming": [
      {
        "behind": true,
        "crew": "Executive producer",
        "crewOnly": true,
        "episodes": null,
        "guest": false,
        "id": 9100001,
        "name": "Tightrope!",
        "role": "Executive Producer",
        "series": false,
        "voice": false,
        "when": "In development",
        "years": "No date yet"
      }
    ]
  }
}
"""#

    static let cranstonMe = #"""
{
  "credits": [
    {
      "complete": true,
      "count": "62 of 62 watched",
      "fill": [
        {
          "end": 69.56521739130434,
          "lit": true,
          "start": 56.52173913043478
        }
      ],
      "fraction": 1,
      "row": "Watched",
      "seriesId": 1396,
      "short": "Watched",
      "tally": "62 of 62"
    },
    {
      "complete": false,
      "count": "10 of 20 watched",
      "fill": [
        {
          "end": 85.86956521739131,
          "lit": true,
          "start": 82.6086956521739
        },
        {
          "end": 86.95652173913044,
          "lit": false,
          "start": 85.86956521739131
        },
        {
          "end": 91.30434782608695,
          "lit": false,
          "start": 89.13043478260869
        }
      ],
      "fraction": 0.5,
      "row": "10 of 20 watched",
      "seriesId": 103768,
      "short": "10 of 20",
      "tally": "10 of 20"
    },
    {
      "complete": true,
      "count": "2 of 2 watched",
      "fill": [
        {
          "end": 89.13043478260869,
          "lit": true,
          "start": 86.95652173913044
        }
      ],
      "fraction": 1,
      "row": "Watched",
      "seriesId": 60059,
      "short": "Watched",
      "tally": "2 of 2"
    }
  ],
  "watched": {
    "episodes": "74 episodes",
    "series": "3 of 67 series"
  }
}
"""#

    static let degusMe = #"""
{
  "credits": [],
  "watched": null
}
"""#

    static let awards = #"""
{
  "counts": "34 wins, 53 nominations",
  "nominated": [
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Limited or Anthology Series or Movie",
      "work": "All the Way",
      "year": "2025"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Male Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2023"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Drama Series",
      "work": "Breaking Bad",
      "year": "2022"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Cast in a Motion Picture",
      "work": "Breaking Bad",
      "year": "2022"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2021"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Guest Actor in a Comedy Series",
      "work": "The Studio",
      "year": "2020"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Guest Actor in a Comedy Series",
      "work": "The Studio",
      "year": "2018"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Cast in a Motion Picture",
      "work": "All the Way",
      "year": "2018"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Limited or Anthology Series or Movie",
      "work": "All the Way",
      "year": "2017"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Male Actor in a Drama Series",
      "work": "All the Way",
      "year": "2017"
    },
    {
      "award": "Academy Award for Best Actor",
      "work": "Trumbo",
      "year": "2016"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Drama Series",
      "work": "Breaking Bad",
      "year": "2016"
    },
    {
      "award": "BAFTA Award for Best Actor in a Leading Role",
      "work": "Trumbo",
      "year": "2015"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Cast in a Motion Picture",
      "work": "Argo",
      "year": "2014"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Your Honor",
      "year": "2013"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2013"
    },
    {
      "award": "Laurence Olivier Award for Best Actor",
      "work": "Network",
      "year": "2013"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2013"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Male Actor in a Drama Series",
      "work": "Argo",
      "year": "2013"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Guest Actor in a Comedy Series",
      "work": "The Studio",
      "year": "2012"
    },
    {
      "award": "Satellite Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "Saturn Award for Best Actor on Television",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Cast in a Motion Picture",
      "work": "Argo",
      "year": "2012"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "All the Way",
      "year": "2011"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2011"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Sneaky Pete",
      "year": "2011"
    },
    {
      "award": "BAFTA Award for Best Actor in a Leading Role",
      "work": "Trumbo",
      "year": "2010"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Breaking Bad",
      "year": "2010"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "The Studio",
      "year": "2009"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2008"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Breaking Bad",
      "year": "2008"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "The Studio",
      "year": "2008"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "All the Way",
      "year": "2007"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Your Honor",
      "year": "2007"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "The Studio",
      "year": "2007"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2007"
    },
    {
      "award": "Satellite Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2007"
    },
    {
      "award": "Saturn Award for Best Actor on Television",
      "work": "Breaking Bad",
      "year": "2007"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Breaking Bad",
      "year": "2006"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "Trumbo",
      "year": "2004"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "All the Way",
      "year": "2003"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Your Honor",
      "year": "2003"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "Trumbo",
      "year": "2003"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2003"
    },
    {
      "award": "Satellite Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2003"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2002"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2002"
    },
    {
      "award": "Saturn Award for Best Actor on Television",
      "work": "Breaking Bad",
      "year": "2002"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Sneaky Pete",
      "year": "2001"
    }
  ],
  "title": "Bryan Cranston’s awards",
  "won": [
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2025"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Male Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2025"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Guest Actor in a Comedy Series",
      "work": "The Studio",
      "year": "2024"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Cast in a Motion Picture",
      "work": "Breaking Bad",
      "year": "2024"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Limited or Anthology Series or Movie",
      "work": "All the Way",
      "year": "2023"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Drama Series",
      "work": "Breaking Bad",
      "year": "2020"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Cast in a Motion Picture",
      "work": "All the Way",
      "year": "2020"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2019"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Male Actor in a Drama Series",
      "work": "All the Way",
      "year": "2019"
    },
    {
      "award": "Laurence Olivier Award for Best Actor",
      "work": "Network",
      "year": "2018"
    },
    {
      "award": "Tony Award for Best Actor in a Play",
      "work": "All the Way",
      "year": "2018"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Lead Actor in a Limited or Anthology Series or Movie",
      "work": "All the Way",
      "year": "2015"
    },
    {
      "award": "Screen Actors Guild Award for Outstanding Performance by a Male Actor in a Drama Series",
      "work": "Argo",
      "year": "2015"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2014"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Breaking Bad",
      "year": "2014"
    },
    {
      "award": "Golden Globe Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2014"
    },
    {
      "award": "Primetime Emmy Award for Outstanding Drama Series",
      "work": "Breaking Bad",
      "year": "2014"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "All the Way",
      "year": "2013"
    },
    {
      "award": "Peabody Award",
      "work": "Breaking Bad",
      "year": "2013"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2013"
    },
    {
      "award": "Satellite Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2013"
    },
    {
      "award": "Saturn Award for Best Actor on Television",
      "work": "Breaking Bad",
      "year": "2013"
    },
    {
      "award": "Tony Award for Best Actor in a Play",
      "work": "Network",
      "year": "2013"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Breaking Bad",
      "year": "2012"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "All the Way",
      "year": "2009"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Your Honor",
      "year": "2009"
    },
    {
      "award": "People’s Choice Award for Favorite Cable TV Actor",
      "work": "Breaking Bad",
      "year": "2008"
    },
    {
      "award": "Satellite Award for Best Actor – Television Series Drama",
      "work": "Breaking Bad",
      "year": "2008"
    },
    {
      "award": "Saturn Award for Best Actor on Television",
      "work": "Breaking Bad",
      "year": "2008"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Sneaky Pete",
      "year": "2007"
    },
    {
      "award": "Critics’ Choice Television Award for Best Actor in a Drama Series",
      "work": "Breaking Bad",
      "year": "2004"
    },
    {
      "award": "Gold Derby Award for Drama Actor",
      "work": "Breaking Bad",
      "year": "2004"
    },
    {
      "award": "Saturn Award for Best Actor on Television",
      "work": "Breaking Bad",
      "year": "2003"
    },
    {
      "award": "Television Critics Association Award for Individual Achievement in Drama",
      "work": "Breaking Bad",
      "year": "2002"
    }
  ]
}
"""#

    static let selfCredits = #"""
{
  "label": "As himself",
  "rows": [
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200018,
      "name": "Live with Kelly and Ryan",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2017"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "3 episodes",
      "guest": false,
      "id": 9200003,
      "name": "The Late Show with Stephen Colbert",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2015"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200004,
      "name": "The Late Late Show with James Corden",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2015"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200023,
      "name": "Hot Ones",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2015"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "6 episodes",
      "guest": false,
      "id": 9200001,
      "name": "The Tonight Show Starring Jimmy Fallon",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2014"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200002,
      "name": "Late Night with Seth Meyers",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2014"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200046,
      "name": "Hollywood Game Night",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2013"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200016,
      "name": "CBS This Morning",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2012"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200024,
      "name": "Actors on Actors",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2012"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200025,
      "name": "The Jonathan Ross Show",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2011"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200035,
      "name": "Piers Morgan Tonight",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2011"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200013,
      "name": "Conan",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2010"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200026,
      "name": "Lorraine",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2010"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200019,
      "name": "Watch What Happens Live with Andy Cohen",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2009"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200006,
      "name": "The Graham Norton Show",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2007"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "9 episodes",
      "guest": false,
      "id": 9200005,
      "name": "Jimmy Kimmel Live!",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2003"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "4 episodes",
      "guest": false,
      "id": 9200012,
      "name": "The Ellen DeGeneres Show",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2003"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200021,
      "name": "Real Time with Bill Maher",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2003"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200043,
      "name": "Dinner for Five",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "2001"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200017,
      "name": "The View",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1997"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200022,
      "name": "The Daily Show",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1996"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "3 episodes",
      "guest": false,
      "id": 9200032,
      "name": "Access Hollywood",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1996"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "4 episodes",
      "guest": false,
      "id": 9200038,
      "name": "Critics’ Choice Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1996"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "5 episodes",
      "guest": false,
      "id": 9200008,
      "name": "Screen Actors Guild Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1995"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200020,
      "name": "Inside the Actors Studio",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1994"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "3 episodes",
      "guest": false,
      "id": 9200031,
      "name": "Extra",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1994"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200028,
      "name": "Late Night with Conan O’Brien",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1993"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200039,
      "name": "MTV Movie & TV Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1992"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200034,
      "name": "Charlie Rose",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1991"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200042,
      "name": "Gotham Independent Film Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1991"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200027,
      "name": "This Morning",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1988"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200040,
      "name": "Kids’ Choice Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1988"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200044,
      "name": "Comic Relief",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1988"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200029,
      "name": "Biography",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1987"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200033,
      "name": "Larry King Live",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1985"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200041,
      "name": "Television Critics Association Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1985"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "5 episodes",
      "guest": false,
      "id": 9200030,
      "name": "Entertainment Tonight",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1981"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "3 episodes",
      "guest": false,
      "id": 9200011,
      "name": "Saturday Night Live",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1975"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "4 episodes",
      "guest": false,
      "id": 9200014,
      "name": "Good Morning America",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1975"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200045,
      "name": "Sesame Street",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1969"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200010,
      "name": "The Tony Awards",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1967"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "6 episodes",
      "guest": false,
      "id": 9200009,
      "name": "Golden Globe Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1956"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "1 episode",
      "guest": false,
      "id": 9200037,
      "name": "British Academy Television Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1955"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "2 episodes",
      "guest": false,
      "id": 9200036,
      "name": "Academy Awards",
      "role": "Himself",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1953"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "3 episodes",
      "guest": false,
      "id": 9200015,
      "name": "Today",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1952"
    },
    {
      "behind": false,
      "crew": "",
      "crewOnly": false,
      "episodes": "7 episodes",
      "guest": false,
      "id": 9200007,
      "name": "Primetime Emmy Awards",
      "role": "Self",
      "series": true,
      "voice": false,
      "when": null,
      "years": "1949"
    }
  ]
}
"""#
}
#endif
