#if DEMO
import Foundation

/// Connected apps' demo answers: the App API's contract fixtures as they
/// are (`contract/app/connections*`, `plex*`): nothing connected yet, a
/// link that works, Sync now queued, a card with no detail, the review's
/// writes, a Disconnect, Plex's writes and the welcome's connect step. Copied from the fixtures as
/// they are: copy them again rather than edit.
nonisolated enum DemoConnectionsData {
    /// `GET /api/app/me/connections`
    static let page = #"""
{
  "cards": [
    {
      "broughtIn": null,
      "colours": {
        "brand": "#e50914",
        "ground": "#241618",
        "pill": {
          "fill": "#e50914",
          "ink": "#ffffff"
        },
        "lit": 0.46,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#f1787e",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#110b0c",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Netflix",
      "disconnect": null,
      "fact": null,
      "id": "netflix",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg",
      "name": "Netflix",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "netflix.com",
        "sessionCookie": "NetflixId",
        "url": "https://www.netflix.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Netflix and switch to your profile, then press Done.",
          "linking": "Connecting Netflix…",
          "notSignedIn": "You’re not signed in to Netflix yet. Sign in, then press Done.",
          "title": "Connect Netflix"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Netflix in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "Your watched episodes sync from Netflix and show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#0ca7b7",
        "ground": "#131722",
        "pill": {
          "fill": "#088092",
          "ink": "#ffffff"
        },
        "lit": 0.43,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#79cfd7",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#090b10",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": null,
      "disconnect": null,
      "fact": {
        "short": "Manual",
        "word": "Manual sync only"
      },
      "id": "disney",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/97yvRBw1GzX7fXprcF80er19ot.jpg",
      "name": "Disney+",
      "note": "Disney+ connects through the tvseri.es extension for Chrome on a computer.",
      "notThisShow": 0,
      "pill": {
        "tone": "unavailable",
        "word": "Unavailable"
      },
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": null,
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "dash",
        "strong": false
      },
      "steps": [],
      "surface": "unavailable",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#b0b0b8",
        "ground": "#18181a",
        "pill": {
          "fill": "#b0b0b8",
          "ink": "#000000"
        },
        "lit": 0.345,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#d4d4d8",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#0c0c0c",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Apple TV+",
      "disconnect": null,
      "fact": null,
      "id": "appletv",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg",
      "name": "Apple TV+",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "tv.apple.com",
        "sessionCookie": "media-user-token",
        "url": "https://tv.apple.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Apple TV+, then press Done.",
          "linking": "Connecting Apple TV+…",
          "notSignedIn": "You’re not signed in to Apple TV+ yet. Sign in, then press Done.",
          "title": "Connect Apple TV+"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Apple TV+ in the page that opens.",
        "Press Done once you’re signed in.",
        "The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#2a76ff",
        "ground": "#131a26",
        "pill": {
          "fill": "#0064ff",
          "ink": "#ffffff"
        },
        "lit": 0.46,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#8ab4ff",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#090c12",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Paramount+",
      "disconnect": null,
      "fact": null,
      "id": "paramount",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/h5DcR0J2EESLitnhR8xLG1QymTE.jpg",
      "name": "Paramount+",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "www.paramountplus.com",
        "sessionCookie": "CBS_COM",
        "url": "https://www.paramountplus.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Paramount+ and switch to your profile, then press Done.",
          "linking": "Connecting Paramount+…",
          "notSignedIn": "You’re not signed in to Paramount+ yet. Sign in, then press Done.",
          "title": "Connect Paramount+"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Paramount+ in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#00a8e1",
        "ground": "#141d22",
        "pill": {
          "fill": "#00a8e1",
          "ink": "#00141c"
        },
        "lit": 0.39,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#73cfef",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#0a0e10",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Prime Video",
      "disconnect": null,
      "fact": null,
      "id": "prime",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/pvske1MyAoymrs5bguRfVqYiM9a.jpg",
      "name": "Prime Video",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "primevideo.com",
        "sessionCookie": "session-token",
        "url": "https://www.primevideo.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Prime Video and switch to your profile, then press Done.",
          "linking": "Connecting Prime Video…",
          "notSignedIn": "You’re not signed in to Prime Video yet. Sign in, then press Done.",
          "title": "Connect Prime Video"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Prime Video in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "Your watched episodes sync from Prime Video and show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#ffffff",
        "ground": "#18181a",
        "pill": {
          "fill": "#ffffff",
          "ink": "#000000"
        },
        "lit": 0.215,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#ffffff",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#0c0c0c",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect HBO Max",
      "disconnect": null,
      "fact": null,
      "id": "hbomax",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/jbe4gVSfRlbPTdESXhEKpornsfu.jpg",
      "name": "HBO Max",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "api.hbomax.com",
        "sessionCookie": "st",
        "url": "https://www.hbomax.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to HBO Max and switch to your profile, then press Done.",
          "linking": "Connecting HBO Max…",
          "notSignedIn": "You’re not signed in to HBO Max yet. Sign in, then press Done.",
          "title": "Connect HBO Max"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to HBO Max in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A series you start and finish in one go can take up to a week to appear."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#ff4c98",
        "ground": "#24161d",
        "pill": {
          "fill": "#ff4c98",
          "ink": "#1f0612"
        },
        "lit": 0.44,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#ff9dc6",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#110b0e",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect BBC iPlayer",
      "disconnect": null,
      "fact": null,
      "id": "bbc",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/nc8Tpsr8SqCbsTUogPDD06gGzB3.jpg",
      "name": "BBC iPlayer",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "bbc.co.uk",
        "sessionCookie": "ckns_id",
        "url": "https://www.bbc.co.uk/iplayer",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to BBC iPlayer, then press Done.",
          "linking": "Connecting BBC iPlayer…",
          "notSignedIn": "You’re not signed in to BBC iPlayer yet. Sign in, then press Done.",
          "title": "Connect BBC iPlayer"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to BBC iPlayer in the page that opens.",
        "Press Done once you’re signed in.",
        "The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    }
  ],
  "groups": {
    "mediaServer": {
      "note": "Needs Plex Pass",
      "title": "Media server"
    },
    "streaming": {
      "title": "Streaming services"
    }
  },
  "howItWorks": {
    "across": {
      "nodes": [
        {
          "accent": false,
          "icon": "browser",
          "lines": [
            "the service’s sign-in",
            "on Done"
          ],
          "step": 0,
          "title": "tvseri.es app"
        },
        {
          "accent": false,
          "icon": "api",
          "lines": [
            "checks it works",
            "encrypts it"
          ],
          "step": 1,
          "title": "tvseri.es API"
        },
        {
          "accent": false,
          "icon": "key",
          "lines": [
            "envelope encryption",
            "tied to you + the service"
          ],
          "step": 2,
          "title": "AWS KMS"
        },
        {
          "accent": false,
          "icon": "database",
          "lines": [
            "encrypted at rest",
            "AES-256-GCM ciphertext",
            "+ wrapped data key"
          ],
          "step": 3,
          "title": "Database"
        },
        {
          "accent": true,
          "icon": "lock",
          "lines": [
            "nightly or Sync now",
            "only it can decrypt"
          ],
          "step": 4,
          "title": "Sync job"
        },
        {
          "accent": false,
          "icon": "history",
          "lines": [
            "on tvseri.es",
            "tagged by service"
          ],
          "step": 6,
          "title": "Your history"
        }
      ],
      "pills": [
        {
          "cyan": false,
          "lines": [
            "HTTPS (TLS)",
            "your account"
          ],
          "step": 1
        },
        {
          "cyan": false,
          "lines": [
            "new data key"
          ],
          "step": 2
        },
        {
          "cyan": false,
          "lines": [
            "stores it"
          ],
          "step": 3
        },
        {
          "cyan": false,
          "lines": [
            "after Connect",
            "then again"
          ],
          "step": 4
        },
        {
          "cyan": true,
          "lines": [
            "decrypt",
            "only here"
          ],
          "step": 4
        },
        {
          "cyan": true,
          "lines": [
            "reads"
          ],
          "step": 5
        },
        {
          "cyan": false,
          "lines": [
            "episodes"
          ],
          "step": 6
        },
        {
          "cyan": false,
          "lines": [
            "marks episodes watched"
          ],
          "step": 6
        }
      ],
      "service": {
        "line": "on the service",
        "logos": [
          "netflix",
          "prime",
          "bbc",
          "hbomax",
          "paramount",
          "appletv"
        ],
        "title": "Watch history"
      },
      "zones": [
        {
          "label": "THE APP",
          "sub": null
        },
        {
          "label": "TVSERI.ES · AWS",
          "sub": "eu-west-2 (London)"
        },
        {
          "label": "THE SERVICE",
          "sub": null
        }
      ]
    },
    "caption": "Encrypted with a key held in AWS KMS (AES-256-GCM, tied to your account and the service). Only the sync job can decrypt it.",
    "down": {
      "nodes": [
        {
          "accent": false,
          "icon": "browser",
          "lines": [
            "the service’s sign-in"
          ],
          "step": 0,
          "title": "tvseri.es app"
        },
        {
          "accent": false,
          "icon": "api",
          "lines": [
            "checks it works",
            "encrypts it"
          ],
          "step": 1,
          "title": "tvseri.es API"
        },
        {
          "accent": false,
          "icon": "key",
          "lines": [
            "envelope encryption",
            "tied to you",
            "+ the service"
          ],
          "step": 2,
          "title": "AWS KMS"
        },
        {
          "accent": false,
          "icon": "database",
          "lines": [
            "encrypted at rest",
            "AES-256-GCM",
            "+ wrapped data key"
          ],
          "step": 3,
          "title": "Database"
        },
        {
          "accent": true,
          "icon": "lock",
          "lines": [
            "nightly or Sync now",
            "only it can decrypt"
          ],
          "step": 4,
          "title": "Sync job"
        },
        {
          "accent": false,
          "icon": "history",
          "lines": [
            "on tvseri.es"
          ],
          "step": 6,
          "title": "Your history"
        }
      ],
      "pills": [
        {
          "cyan": false,
          "lines": [
            "HTTPS (TLS)",
            "your account"
          ],
          "step": 1
        },
        {
          "cyan": false,
          "lines": [
            "stores it"
          ],
          "step": 3
        },
        {
          "cyan": false,
          "lines": [
            "new data key"
          ],
          "step": 2
        },
        {
          "cyan": false,
          "lines": [
            "after Connect",
            "then again"
          ],
          "step": 4
        },
        {
          "cyan": true,
          "lines": [
            "decrypt"
          ],
          "step": 4
        },
        {
          "cyan": false,
          "lines": [
            "marks watched"
          ],
          "step": 6
        },
        {
          "cyan": true,
          "lines": [
            "reads history"
          ],
          "step": 5
        }
      ],
      "service": {
        "line": "on the service",
        "logos": [
          "netflix",
          "prime",
          "bbc",
          "hbomax",
          "paramount",
          "appletv"
        ],
        "title": "Watch history"
      },
      "zones": [
        {
          "label": "THE APP",
          "sub": null
        },
        {
          "label": "TVSERI.ES · AWS",
          "sub": "eu-west-2 (London)"
        },
        {
          "label": "THE SERVICE",
          "sub": null
        }
      ]
    },
    "label": "How a sign-in moves: when you press Done, the tvseri.es app sends the service’s sign-in over HTTPS, with your account, to the tvseri.es API, which checks it works and encrypts it with a key held in AWS KMS (envelope encryption, AES-256-GCM, tied to your account and the service), storing it in a database in London. Only the sync job can decrypt it; after you connect, then every night, it reads your watch history on the service and marks episodes watched in your tvseri.es history.",
    "open": "How it works",
    "repo": {
      "label": "github.com/koenoe/tvseri.es",
      "url": "https://github.com/koenoe/tvseri.es"
    },
    "title": "How it works"
  },
  "lede": "Your streaming services and media server mark episodes watched here.",
  "plex": {
    "actions": null,
    "colours": {
      "brand": "#e5a00d",
      "ground": "#1d1a15",
      "pill": {
        "fill": "#e5a00d",
        "ink": "#1d1400"
      },
      "glow": {
        "height": 165,
        "stops": [
          {
            "at": 0,
            "colour": "#ffba28",
            "opacity": 0.8
          },
          {
            "at": 0.38,
            "colour": "#f0a814",
            "opacity": 0.3
          },
          {
            "at": 1,
            "colour": "#e5a00d",
            "opacity": 0
          }
        ],
        "width": 290
      },
      "lit": 0.1,
      "lit2": 0.08,
      "opened": {
        "block": {
          "colour": "#fff3dc",
          "fill": 0.07,
          "rim": 0.07
        },
        "ground": "#0e0c0a",
        "halo": [
          0.07,
          0.04
        ],
        "wash": [
          0.02,
          0.01
        ]
      }
    },
    "create": {
      "label": "Create my Plex URL",
      "toast": "Created your webhook URL: paste it into Plex. It works within a minute."
    },
    "lastWatched": null,
    "name": "Plex",
    "options": null,
    "pill": null,
    "state": "none",
    "status": {
      "after": null,
      "at": null,
      "dot": "none",
      "strong": false,
      "text": "Not connected"
    },
    "steps": [
      "Create and copy your URL. It’s yours alone: anyone with it can mark episodes on your profile.",
      "In Plex: Settings → Webhooks (under your account) → Add Webhook.",
      "Paste it, Save Changes, and finish any episode: it shows up here."
    ],
    "surface": "available",
    "url": null,
    "week": null
  },
  "summary": "Netflix, Prime Video and more",
  "summaryAt": null,
  "wallet": {
    "front": null,
    "order": []
  },
  "words": {
    "done": "Done",
    "more": "More you can connect",
    "unreachable": "Couldn’t reach tvseri.es. Check your connection and try again."
  }
}
"""#

    /// `POST /api/app/me/connections/:service/link`
    static let linked = #"""
{
  "notice": null,
  "ok": true,
  "profile": "Robin"
}
"""#

    /// `POST /api/app/me/connections/:service/sync`
    static let queued = #"""
{
  "state": "queued"
}
"""#

    /// `GET /api/app/me/connections/:service`
    static let detail = #"""
{
  "activity": null,
  "latest": null,
  "notThisShow": null,
  "review": null
}
"""#

    /// `POST …/review/resolve`
    static let resolved = #"""
{
  "closed": [
    "8101"
  ],
  "failed": null,
  "open": [
    {
      "id": "ambiguous",
      "items": [],
      "name": "Which series?",
      "skipAll": {
        "confirm": "Skip all",
        "label": "Skip all in Which series?",
        "question": "Skip every entry in Which series?, the ones not shown yet too? They won’t come back."
      },
      "what": "Pick the right one and its episodes come in"
    },
    {
      "id": "not-found",
      "items": [
        {
          "ask": {
            "episodes": [
              {
                "episodeNumber": 1,
                "label": "E01 · One",
                "seasonNumber": 1,
                "toast": "Top Boy S01E01"
              },
              {
                "episodeNumber": 2,
                "label": "E02 · Two",
                "seasonNumber": 1,
                "toast": "Top Boy S01E02"
              }
            ],
            "kind": "episode",
            "prompt": "Top Boy (2019) · Season 1: which episode was it?",
            "seriesId": 7
          },
          "entries": [
            {
              "key": "8103",
              "label": "Top Boy: Season 1: Episode 9",
              "row": {
                "episode": "Episode 9",
                "season": "Season 1",
                "title": "Top Boy"
              },
              "watchedAt": 1790971200000
            }
          ],
          "key": "en:8103",
          "query": "Top Boy",
          "title": "Top Boy: Season 1: Episode 9",
          "why": "Could not find episode “Episode 9”"
        }
      ],
      "name": "Not found",
      "skipAll": {
        "confirm": "Skip all",
        "label": "Skip all in Not found",
        "question": "Skip every entry in Not found, the ones not shown yet too? They won’t come back."
      },
      "what": "No series or episode by that name on TMDB"
    },
    {
      "id": "looks-watched",
      "items": [],
      "name": "Looks watched",
      "skipAll": {
        "confirm": "Skip all",
        "label": "Skip all in Looks watched",
        "question": "Skip every entry in Looks watched, the ones not shown yet too? They won’t come back."
      },
      "what": "Mark the ones you did finish"
    }
  ],
  "toast": "Marked 1 episode of Top Boy (2019)"
}
"""#

    /// `POST …/review/dismiss`
    static let dismissed = #"""
{
  "closed": [
    "8102",
    "8106"
  ],
  "failed": null,
  "toast": "Skipped Kingdom of Dreams"
}
"""#

    /// `POST …/review/dismiss-all`
    static let dismissedAll = #"""
{
  "closed": 12,
  "toast": "Skipped 12 entries"
}
"""#

    /// `GET …/review?cursor=`
    static let reviewPage = #"""
{
  "groups": [
    {
      "id": "ambiguous",
      "items": [],
      "name": "Which series?",
      "skipAll": {
        "confirm": "Skip all",
        "label": "Skip all in Which series?",
        "question": "Skip every entry in Which series?, the ones not shown yet too? They won’t come back."
      },
      "what": "Pick the right one and its episodes come in"
    },
    {
      "id": "not-found",
      "items": [],
      "name": "Not found",
      "skipAll": {
        "confirm": "Skip all",
        "label": "Skip all in Not found",
        "question": "Skip every entry in Not found, the ones not shown yet too? They won’t come back."
      },
      "what": "No series or episode by that name on TMDB"
    },
    {
      "id": "looks-watched",
      "items": [],
      "name": "Looks watched",
      "skipAll": {
        "confirm": "Skip all",
        "label": "Skip all in Looks watched",
        "question": "Skip every entry in Looks watched, the ones not shown yet too? They won’t come back."
      },
      "what": "Mark the ones you did finish"
    }
  ],
  "nextCursor": null,
  "order": []
}
"""#

    /// `DELETE /api/app/me/connections/:service`
    static let disconnected = #"""
{
  "removedAt": null,
  "toast": {
    "title": "Netflix disconnected: nothing more syncs",
    "undo": null
  }
}
"""#

    /// `GET /api/app/me/plex`
    static let plexDetail = #"""
{
  "activity": null
}
"""#

    /// `POST`, `PATCH` and `DELETE /api/app/me/plex`
    static let plexWritten = #"""
{
  "plex": {
    "actions": {
      "disconnect": {
        "confirm": "Disconnect Plex",
        "label": "Disconnect",
        "message": "Plex stops marking episodes here. What’s already marked stays.",
        "toast": "Plex disconnected: the URL no longer works"
      },
      "newUrl": {
        "confirm": "Create a new URL",
        "label": "New URL",
        "message": "Your current URL stops working straight away. You’ll paste the new one into Plex.",
        "toast": "New URL created: paste it into Plex. It works within a minute."
      }
    },
    "colours": {
      "brand": "#e5a00d",
      "ground": "#1d1a15",
      "pill": {
        "fill": "#e5a00d",
        "ink": "#1d1400"
      },
      "glow": {
        "height": 165,
        "stops": [
          {
            "at": 0,
            "colour": "#ffba28",
            "opacity": 0.8
          },
          {
            "at": 0.38,
            "colour": "#f0a814",
            "opacity": 0.3
          },
          {
            "at": 1,
            "colour": "#e5a00d",
            "opacity": 0
          }
        ],
        "width": 290
      },
      "lit": 0.1,
      "lit2": 0.08,
      "opened": {
        "block": {
          "colour": "#fff3dc",
          "fill": 0.07,
          "rim": 0.07
        },
        "ground": "#0e0c0a",
        "halo": [
          0.07,
          0.04
        ],
        "wash": [
          0.02,
          0.01
        ]
      }
    },
    "create": null,
    "lastWatched": null,
    "name": "Plex",
    "options": {
      "pause": {
        "line": "While paused, plays aren’t marked. Handy when someone else watches on your account.",
        "paused": "Scrobbling paused",
        "resumed": "Scrobbling resumed",
        "title": "Pause scrobbling",
        "undo": "Undo",
        "on": false
      },
      "who": {
        "all": "Everyone",
        "choice": "all",
        "lines": {
          "all": "Once Plex has sent a play, you can limit it to that account.",
          "me": "Once Plex has sent a play, you can limit it to that account."
        },
        "me": {
          "accountId": null,
          "label": "Only you"
        },
        "title": "Whose plays count"
      }
    },
    "pill": null,
    "state": "wait",
    "status": {
      "after": null,
      "at": null,
      "dot": "wait",
      "strong": false,
      "text": "Waiting for the first scrobble"
    },
    "steps": [
      "Copy your URL. It’s yours alone: anyone with it can mark episodes on your profile.",
      "In Plex: Settings → Webhooks (under your account) → Add Webhook.",
      "Paste it, Save Changes, and finish any episode: it shows up here."
    ],
    "surface": "available",
    "url": {
      "mask": "••••••••••••••••••••••••",
      "prefix": "https://www.tvseri.es/api/webhooks/scrobble/plex?token=",
      "words": {
        "copied": "Copied your Plex webhook URL",
        "copy": "Copy",
        "copyFailed": "Couldn’t copy your Plex URL. Try again.",
        "hide": "Hide",
        "loadFailed": "Couldn’t load your Plex URL. Try again.",
        "show": "Show",
        "title": "Your URL"
      }
    },
    "week": null
  }
}
"""#

    /// `POST /api/app/me/plex/url` (a made-up token)
    static let plexURL = #"""
{
  "url": "https://www.tvseri.es/api/webhooks/scrobble/plex?token=not-a-real-token-0000000"
}
"""#

    /// `GET /api/app/welcome/history`
    static let welcomeHistory = #"""
{
  "cards": [
    {
      "broughtIn": null,
      "colours": {
        "brand": "#00a8e1",
        "ground": "#141d22",
        "pill": {
          "fill": "#00a8e1",
          "ink": "#00141c"
        },
        "lit": 0.39,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#73cfef",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#0a0e10",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Prime Video",
      "disconnect": null,
      "fact": null,
      "id": "prime",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/pvske1MyAoymrs5bguRfVqYiM9a.jpg",
      "name": "Prime Video",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "primevideo.com",
        "sessionCookie": "session-token",
        "url": "https://www.primevideo.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Prime Video and switch to your profile, then press Done.",
          "linking": "Connecting Prime Video…",
          "notSignedIn": "You’re not signed in to Prime Video yet. Sign in, then press Done.",
          "title": "Connect Prime Video"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Prime Video in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "Your watched episodes sync from Prime Video and show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#e50914",
        "ground": "#241618",
        "pill": {
          "fill": "#e50914",
          "ink": "#ffffff"
        },
        "lit": 0.46,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#f1787e",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#110b0c",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Netflix",
      "disconnect": null,
      "fact": null,
      "id": "netflix",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg",
      "name": "Netflix",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "netflix.com",
        "sessionCookie": "NetflixId",
        "url": "https://www.netflix.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Netflix and switch to your profile, then press Done.",
          "linking": "Connecting Netflix…",
          "notSignedIn": "You’re not signed in to Netflix yet. Sign in, then press Done.",
          "title": "Connect Netflix"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Netflix in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "Your watched episodes sync from Netflix and show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#ffffff",
        "ground": "#18181a",
        "pill": {
          "fill": "#ffffff",
          "ink": "#000000"
        },
        "lit": 0.215,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#ffffff",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#0c0c0c",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect HBO Max",
      "disconnect": null,
      "fact": null,
      "id": "hbomax",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/jbe4gVSfRlbPTdESXhEKpornsfu.jpg",
      "name": "HBO Max",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "api.hbomax.com",
        "sessionCookie": "st",
        "url": "https://www.hbomax.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to HBO Max and switch to your profile, then press Done.",
          "linking": "Connecting HBO Max…",
          "notSignedIn": "You’re not signed in to HBO Max yet. Sign in, then press Done.",
          "title": "Connect HBO Max"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to HBO Max in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A series you start and finish in one go can take up to a week to appear."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#2a76ff",
        "ground": "#131a26",
        "pill": {
          "fill": "#0064ff",
          "ink": "#ffffff"
        },
        "lit": 0.46,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#8ab4ff",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#090c12",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Paramount+",
      "disconnect": null,
      "fact": null,
      "id": "paramount",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/h5DcR0J2EESLitnhR8xLG1QymTE.jpg",
      "name": "Paramount+",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "www.paramountplus.com",
        "sessionCookie": "CBS_COM",
        "url": "https://www.paramountplus.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Paramount+ and switch to your profile, then press Done.",
          "linking": "Connecting Paramount+…",
          "notSignedIn": "You’re not signed in to Paramount+ yet. Sign in, then press Done.",
          "title": "Connect Paramount+"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Paramount+ in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#b0b0b8",
        "ground": "#18181a",
        "pill": {
          "fill": "#b0b0b8",
          "ink": "#000000"
        },
        "lit": 0.345,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#d4d4d8",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#0c0c0c",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect Apple TV+",
      "disconnect": null,
      "fact": null,
      "id": "appletv",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg",
      "name": "Apple TV+",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "tv.apple.com",
        "sessionCookie": "media-user-token",
        "url": "https://tv.apple.com/",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to Apple TV+, then press Done.",
          "linking": "Connecting Apple TV+…",
          "notSignedIn": "You’re not signed in to Apple TV+ yet. Sign in, then press Done.",
          "title": "Connect Apple TV+"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to Apple TV+ in the page that opens.",
        "Press Done once you’re signed in.",
        "The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    },
    {
      "broughtIn": null,
      "colours": {
        "brand": "#ff4c98",
        "ground": "#24161d",
        "pill": {
          "fill": "#ff4c98",
          "ink": "#1f0612"
        },
        "lit": 0.44,
        "lit2": 0.16,
        "glow": null,
        "opened": {
          "block": {
            "colour": "#ff9dc6",
            "fill": 0.1,
            "rim": 0.1
          },
          "ground": "#110b0e",
          "halo": [
            0.17,
            0.11
          ],
          "wash": [
            0.06,
            0.03
          ]
        }
      },
      "connect": "Connect BBC iPlayer",
      "disconnect": null,
      "fact": null,
      "id": "bbc",
      "lastWatched": null,
      "logo": "https://image.tmdb.org/t/p/w154/nc8Tpsr8SqCbsTUogPDD06gGzB3.jpg",
      "name": "BBC iPlayer",
      "note": null,
      "notThisShow": 0,
      "pill": null,
      "profile": null,
      "reconnect": null,
      "review": 0,
      "reviewCue": null,
      "scope": null,
      "signIn": {
        "cookieDomain": "bbc.co.uk",
        "sessionCookie": "ckns_id",
        "url": "https://www.bbc.co.uk/iplayer",
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
        "words": {
          "hint": "Sign in to BBC iPlayer, then press Done.",
          "linking": "Connecting BBC iPlayer…",
          "notSignedIn": "You’re not signed in to BBC iPlayer yet. Sign in, then press Done.",
          "title": "Connect BBC iPlayer"
        }
      },
      "state": "none",
      "status": {
        "after": null,
        "at": null,
        "text": "Not connected",
        "dot": "none",
        "strong": false
      },
      "steps": [
        "Press Connect, then sign in to BBC iPlayer in the page that opens.",
        "Press Done once you’re signed in.",
        "The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here."
      ],
      "surface": "available",
      "sync": null,
      "syncNow": null,
      "week": null
    }
  ],
  "expand": {
    "fewer": "Fewer services",
    "more": "More services · 3"
  },
  "foot": {
    "label": "Skip to Home",
    "line": null,
    "primary": false
  },
  "groups": {
    "mediaServer": {
      "note": "Needs Plex Pass",
      "title": "Media server"
    },
    "streaming": {
      "title": "Streaming services"
    }
  },
  "opens": null,
  "plex": {
    "actions": null,
    "colours": {
      "brand": "#e5a00d",
      "ground": "#1d1a15",
      "pill": {
        "fill": "#e5a00d",
        "ink": "#1d1400"
      },
      "glow": {
        "height": 165,
        "stops": [
          {
            "at": 0,
            "colour": "#ffba28",
            "opacity": 0.8
          },
          {
            "at": 0.38,
            "colour": "#f0a814",
            "opacity": 0.3
          },
          {
            "at": 1,
            "colour": "#e5a00d",
            "opacity": 0
          }
        ],
        "width": 290
      },
      "lit": 0.1,
      "lit2": 0.08,
      "opened": {
        "block": {
          "colour": "#fff3dc",
          "fill": 0.07,
          "rim": 0.07
        },
        "ground": "#0e0c0a",
        "halo": [
          0.07,
          0.04
        ],
        "wash": [
          0.02,
          0.01
        ]
      }
    },
    "create": {
      "label": "Create my Plex URL",
      "toast": "Created your webhook URL: paste it into Plex. It works within a minute."
    },
    "lastWatched": null,
    "name": "Plex",
    "options": null,
    "pill": null,
    "state": "none",
    "status": {
      "after": null,
      "at": null,
      "dot": "none",
      "strong": false,
      "text": "Not connected"
    },
    "steps": [
      "Create and copy your URL. It’s yours alone: anyone with it can mark episodes on your profile.",
      "In Plex: Settings → Webhooks (under your account) → Add Webhook.",
      "Paste it, Save Changes, and finish any episode: it shows up here."
    ],
    "surface": "available",
    "url": null,
    "week": null
  },
  "shown": 3,
  "unconnectable": "Now TV can’t be connected yet. Mark what you watch there by hand in the steps before.",
  "wallet": {
    "front": null,
    "order": []
  },
  "words": {
    "done": "Done",
    "unreachable": "Couldn’t reach tvseri.es. Check your connection and try again."
  }
}
"""#
}
#endif
