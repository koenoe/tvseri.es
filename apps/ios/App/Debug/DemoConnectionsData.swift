#if DEMO
import Foundation

/// Connected apps' demo answers: the App API's contract fixtures as they
/// are (`contract/app/connections*`): nothing connected yet, a link that
/// works, and Sync now queued. Generated from the fixtures; regenerate
/// rather than edit.
nonisolated enum DemoConnectionsData {
    /// `GET /api/app/me/connections`
    static let page = #"""
{
  "cards": [
    {
      "colours": {
        "brand": "#e50914",
        "ground": "#241618",
        "pill": {
          "fill": "#e50914",
          "ink": "#ffffff"
        }
      },
      "connect": "Connect",
      "id": "netflix",
      "logo": "https://image.tmdb.org/t/p/w154/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg",
      "name": "Netflix",
      "note": null,
      "pill": null,
      "profile": null,
      "reconnect": null,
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
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [
        "Press Connect, then sign in to Netflix in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "Your watched episodes sync from Netflix and show up here."
      ],
      "sync": null,
      "syncNow": null
    },
    {
      "colours": {
        "brand": "#0ca7b7",
        "ground": "#131722",
        "pill": {
          "fill": "#088092",
          "ink": "#ffffff"
        }
      },
      "connect": null,
      "id": "disney",
      "logo": "https://image.tmdb.org/t/p/w154/97yvRBw1GzX7fXprcF80er19ot.jpg",
      "name": "Disney+",
      "note": "Disney+ connects through the tvseri.es extension for Chrome on a computer.",
      "pill": {
        "tone": "unavailable",
        "word": "Unavailable"
      },
      "profile": null,
      "reconnect": null,
      "scope": null,
      "signIn": null,
      "state": "none",
      "status": {
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [],
      "sync": null,
      "syncNow": null
    },
    {
      "colours": {
        "brand": "#b0b0b8",
        "ground": "#18181a",
        "pill": {
          "fill": "#b0b0b8",
          "ink": "#000000"
        }
      },
      "connect": "Connect",
      "id": "appletv",
      "logo": "https://image.tmdb.org/t/p/w154/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg",
      "name": "Apple TV+",
      "note": null,
      "pill": null,
      "profile": null,
      "reconnect": null,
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
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [
        "Press Connect, then sign in to Apple TV+ in the page that opens.",
        "Press Done once you’re signed in.",
        "The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here."
      ],
      "sync": null,
      "syncNow": null
    },
    {
      "colours": {
        "brand": "#2a76ff",
        "ground": "#131a26",
        "pill": {
          "fill": "#0064ff",
          "ink": "#ffffff"
        }
      },
      "connect": "Connect",
      "id": "paramount",
      "logo": "https://image.tmdb.org/t/p/w154/h5DcR0J2EESLitnhR8xLG1QymTE.jpg",
      "name": "Paramount+",
      "note": null,
      "pill": null,
      "profile": null,
      "reconnect": null,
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
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [
        "Press Connect, then sign in to Paramount+ in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here."
      ],
      "sync": null,
      "syncNow": null
    },
    {
      "colours": {
        "brand": "#00a8e1",
        "ground": "#141d22",
        "pill": {
          "fill": "#00a8e1",
          "ink": "#00141c"
        }
      },
      "connect": "Connect",
      "id": "prime",
      "logo": "https://image.tmdb.org/t/p/w154/pvske1MyAoymrs5bguRfVqYiM9a.jpg",
      "name": "Prime Video",
      "note": null,
      "pill": null,
      "profile": null,
      "reconnect": null,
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
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [
        "Press Connect, then sign in to Prime Video in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "Your watched episodes sync from Prime Video and show up here."
      ],
      "sync": null,
      "syncNow": null
    },
    {
      "colours": {
        "brand": "#ffffff",
        "ground": "#18181a",
        "pill": {
          "fill": "#ffffff",
          "ink": "#000000"
        }
      },
      "connect": "Connect",
      "id": "hbomax",
      "logo": "https://image.tmdb.org/t/p/w154/jbe4gVSfRlbPTdESXhEKpornsfu.jpg",
      "name": "HBO Max",
      "note": null,
      "pill": null,
      "profile": null,
      "reconnect": null,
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
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [
        "Press Connect, then sign in to HBO Max in the page that opens.",
        "Switch to the profile whose history you want here, then press Done.",
        "The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A series you start and finish in one go can take up to a week to appear."
      ],
      "sync": null,
      "syncNow": null
    },
    {
      "colours": {
        "brand": "#ff4c98",
        "ground": "#24161d",
        "pill": {
          "fill": "#ff4c98",
          "ink": "#1f0612"
        }
      },
      "connect": "Connect",
      "id": "bbc",
      "logo": "https://image.tmdb.org/t/p/w154/nc8Tpsr8SqCbsTUogPDD06gGzB3.jpg",
      "name": "BBC iPlayer",
      "note": null,
      "pill": null,
      "profile": null,
      "reconnect": null,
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
        "at": null,
        "strong": false,
        "text": "Not connected"
      },
      "steps": [
        "Press Connect, then sign in to BBC iPlayer in the page that opens.",
        "Press Done once you’re signed in.",
        "The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here."
      ],
      "sync": null,
      "syncNow": null
    }
  ],
  "lede": "Your streaming services mark episodes watched here.",
  "more": 4,
  "opens": null,
  "summary": null,
  "words": {
    "disconnect": {
      "confirm": "Disconnect",
      "label": "Disconnect",
      "message": "Your synced episodes stay. The sync stops until you connect again."
    },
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
}
#endif
