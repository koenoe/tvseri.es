#if DEMO
import Foundation

/// The Welcome flow in Demo mode and AppTests: the contract's words, for the
/// demo's own member with nothing set up yet. The suggestions are the demo's:
/// three of its series, one in each state.
nonisolated enum DemoWelcomeData {
    static let welcome = DemoContract.answer("welcome/new-member") { welcome in
        welcome["setup"] = NSNull()
        welcome["username"] = (welcome["username"] as? [String: Any])?.merging(["current": "alex"]) { $1 }
    }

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
