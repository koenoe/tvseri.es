#if DEMO
import Foundation

/// Contract fixtures for the Welcome flow in Demo mode and AppTests.
nonisolated enum DemoWelcomeData {
    static let welcome = #"""
    {
      "actions": {
        "back": "Back",
        "continue": "Continue",
        "continueWith": "Continue with {n}",
        "done": "Done",
        "doneForNow": "Done for now",
        "finishWithoutConnecting": "Skip & finish",
        "later": "Set up later",
        "offline": "You’re offline. Reconnect to save your picks.",
        "skip": "Skip this step",
        "step": "Step {n} of {total}"
      },
      "grid": {
        "end": "That’s all we suggest here. Search for anything else.",
        "noResults": "No series called “{q}”",
        "noResultsBody": "Check the spelling, or try fewer words.",
        "search": "Search series",
        "showMore": "Show more"
      },
      "history": {
        "body": "Your history on your services can come in too, but only from a computer. Do it later: it waits for you in Finish setting up.",
        "link": {
          "path": "/settings/connected-apps",
          "subtitle": "On a computer, on tvseri.es. It waits for you in Finish setting up.",
          "title": "Bring in your watch history"
        },
        "onProfile": "On your profile so far · {n}",
        "title": "Bring in the rest"
      },
      "intro": {
        "body": "A few steps, about a minute: your services, what you’re watching, what you’ve seen and a username.",
        "start": "Start",
        "title": "Welcome"
      },
      "region": {
        "change": "Change",
        "changeLabel": "Change region, currently {country}",
        "code": "GB",
        "dropped": {
          "many": "{services} aren’t offered in {country}, so they’re left out.",
          "one": "{services} isn’t offered in {country}, so it’s left out."
        },
        "failed": "The services for your region didn’t load.",
        "fromAccount": "from your account",
        "fromDevice": "from your device’s language",
        "line": "Services in {country} · {origin}",
        "popular": "Popular where you are"
      },
      "search": {
        "error": "Search isn’t working right now",
        "errorBody": "Nothing you picked is lost. Try again in a moment.",
        "moreFailed": "More suggestions didn’t load.",
        "offline": "Search needs a connection",
        "offlineBody": "You’re offline. The suggestions still work; search comes back with the connection.",
        "result": "1 result",
        "results": "{n} results",
        "retry": "Try again",
        "searching": "Searching…",
        "suggestionsFailed": "The suggestions didn’t load."
      },
      "services": {
        "body": "Pick yours. The suggestions in the next steps start from them.",
        "none": "None picked",
        "picked": "{n} picked",
        "title": "Which services do you use?"
      },
      "setup": null,
      "states": {
        "upTo": "Up to {code}",
        "upToSeason": "Up to S{n}"
      },
      "steps": [
        "services",
        "watching",
        "watched",
        "username",
        "history"
      ],
      "top": {
        "backdrop": "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/ds_pluribus_bd.jpg",
        "backdropColor": "#212628",
        "label": "Today’s top series",
        "seriesId": 225171,
        "title": "Pluribus"
      },
      "username": {
        "address": "tvseri.es/u/",
        "alternatives": [
          "calm-otter-412",
          "brave-heron-118",
          "quiet-wren-903"
        ],
        "another": "Another one",
        "body": "It’s your profile’s address. You can change it later in Settings.",
        "current": "alex",
        "nothingPicked": "Nothing picked yet. Your profile starts empty and fills as you watch.",
        "picked": {
          "caughtUp": "{n} caught up",
          "watching": "{n} Watching",
          "watchlist": "{n} on Watchlist"
        },
        "rules": "Lowercase letters, numbers and single dashes · 3 to 30",
        "taken": "That username was just taken. Change it in Settings.",
        "title": "Pick a username"
      },
      "watched": {
        "allOfIt": "All of it",
        "body": "Tap every series you’ve seen all of. Pick a season for the ones you stopped.",
        "onWatching": "Watching · {label}",
        "pickSeason": "Pick a season",
        "season": "Season {n}",
        "question": "How far did you get?",
        "seasonNote": "Marks every episode up to the end of that season as seen.",
        "seasons": "{title}: seen up to a season",
        "stopNote": "Goes on your Stopped shelf. Still watching? Add it in the step before.",
        "stoppedAfter": "Stopped after {label}",
        "stoppedPartWay": "Stopped part way…",
        "tabs": [
          {
            "label": "Top rated",
            "list": "top-rated"
          },
          {
            "label": "Trending",
            "list": "trending"
          }
        ],
        "title": "What have you watched?"
      },
      "watching": {
        "answers": {
          "seenAll": "Seen it all",
          "started": "Just started",
          "upTo": "I’m up to…",
          "watchlist": "Watchlist"
        },
        "body": "Say where you’re up to. Your next episodes go on Home.",
        "datesLater": "You can add dates later in your watch history.",
        "notOut": "Not out yet: {premiere}. It goes on your calendar.",
        "onWatched": "Watched · {label}",
        "question": "Are you watching this?",
        "title": "What are you watching?",
        "upTo": {
          "body": "Marks it and everything before it.",
          "failed": "Episodes didn’t load right now.",
          "notOut": "E{n} isn’t out yet; the episodes after it aren’t either.",
          "outOn": "E{n} is out {date}; the episodes after it aren’t either.",
          "title": "Which episode did you watch last?"
        }
      }
    }
    """#

    static let suggestions = #"""
    {
      "items": [
        {
          "backdropColor": "#1c2223",
          "poster": null,
          "premiere": null,
          "seriesId": 136315,
          "slug": "the-bear",
          "state": null,
          "subline": "Disney+",
          "title": "The Bear"
        },
        {
          "backdropColor": "#192428",
          "poster": null,
          "premiere": null,
          "seriesId": 95396,
          "slug": "severance",
          "state": { "kind": "watching", "label": "Up to S02E03" },
          "subline": "Apple TV+",
          "title": "Severance"
        },
        {
          "backdropColor": "#231d19",
          "poster": null,
          "premiere": null,
          "seriesId": 1396,
          "slug": "breaking-bad",
          "state": { "kind": "finished", "label": "Seen it all" },
          "subline": "Netflix",
          "title": "Breaking Bad"
        }
      ],
      "nextPage": null,
      "top": null
    }
    """#

    static let states = #"{"states":[]}"#
    static let stamped = #"{"dismissed":false,"usernameChosen":true,"welcomeSeen":true}"#
}
#endif
