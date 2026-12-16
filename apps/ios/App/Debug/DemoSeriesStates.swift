#if DEMO
import Foundation

/// `GET /api/app/me/series-states` for the demo: the contract's
/// `series-states/member.json` states laid over the asked ids in order
/// (Continue S01E04 · 3 of 7, Continue, Up to date, Finished, On
/// watchlist, new), so a decade's cards show every face.
nonisolated enum DemoSeriesStates {
    private static var faces: [[String: Any]] { [
        ["kind": "watching", "face": ["label": "Continue S01E04", "fact": "3 of 7"], "next": ["season": 1, "episode": 4], "onWatchlist": false],
        ["kind": "watching", "face": ["label": "Continue"], "onWatchlist": false],
        ["kind": "up-to-date", "face": ["label": "Up to date", "fact": "Thu Nov 19"], "onWatchlist": false],
        ["kind": "finished", "face": ["label": "Finished"], "onWatchlist": false],
        ["kind": "watchlist", "face": ["label": "On watchlist"], "onWatchlist": true],
        ["kind": "new", "onWatchlist": false],
    ] }

    static func answer(_ url: URL) -> Data {
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems
        let ids = (query?.first { $0.name == "ids" }?.value ?? "").split(separator: ",").compactMap { Int($0) }
        let states = ids.enumerated().map { index, id in
            var state = faces[index % faces.count]
            state["seriesId"] = id
            return state
        }
        return (try? JSONSerialization.data(withJSONObject: ["states": states])) ?? Data(#"{"states":[]}"#.utf8)
    }
}
#endif
