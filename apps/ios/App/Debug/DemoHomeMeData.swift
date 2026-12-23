#if DEMO
import Foundation

/// The demo stack's signed-in Home: the contract's member, so the personal
/// rows (Continue watching, This week, In progress) draw in demo journeys and
/// UI tests as they do for a member. Without its own `sections`: Home keeps
/// the demo's (their art is bundled, and the UI tests press their tiles).
nonisolated enum DemoHomeMeData {
    static let member = DemoContract.answer("home-me/member") { $0["sections"] = nil }

    /// The member with the two rows the contract's leaves empty, on the
    /// demo's own series.
    static let memberWithEveryRow = DemoContract.edited(member) { me in
        let home = try? JSONSerialization.jsonObject(with: Data(DemoHomeData.home.utf8)) as? [String: Any]
        let sections = home?["sections"] as? [[String: Any]] ?? []
        func items(_ kind: String) -> [[String: Any]] {
            let items = sections.first { $0["kind"] as? String == kind }?["items"] as? [[String: Any]] ?? []
            return Array(items.prefix(8))
        }
        me["becauseYouWatched"] = [
            "items": items("top-picks").map { tile in
                // Every pick says why it's there.
                tile.merging(["line": "Drama, like The Bear", "meta": [["icon": "tag", "kind": "genres", "text": "Drama, like The Bear"]]]) { $1 }
            },
            "subtitle": "Your favourite, minus what you’ve seen",
            "title": "Because you watched The Bear",
        ]
        me["moreGenre"] = [
            // How long each is, in the slide's hook's place.
            "items": items("spotlight").map { $0.merging(["line": "6h 40m"]) { $1 } },
            "subtitle": "Half of your watchlist is Drama",
            "title": "More Drama",
        ]
    }
}
#endif
