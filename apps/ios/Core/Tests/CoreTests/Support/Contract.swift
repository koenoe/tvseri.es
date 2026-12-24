@testable import Core
import Foundation
import Testing

/// The contract fixtures the server's tests write (`contract/app`), the
/// hand-written answers from a later server (`contract/app-future`) and the
/// rules the app replays (`contract/rules`), at the repo root, so both sides
/// test against the same files.
enum Contract {
    private struct Rule<Case: Decodable>: Decodable {
        let cases: [Case]
    }

    static var root: URL {
        URL(filePath: #filePath)
            .deletingLastPathComponent() // Support
            .deletingLastPathComponent() // CoreTests
            .deletingLastPathComponent() // Tests
            .deletingLastPathComponent() // Core
            .deletingLastPathComponent() // ios
            .deletingLastPathComponent() // apps
            .deletingLastPathComponent() // repo root
            .appending(path: "contract")
    }

    /// Every `.json` file for one endpoint, in `app` or `app-future`.
    static func files(_ generation: String, _ endpoint: String) throws -> [URL] {
        let directory = root.appending(path: generation).appending(path: endpoint)
        return try FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "json" }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    /// One fixture, e.g. `file("app/series/the-bear.json")`.
    static func file(_ path: String) -> URL {
        root.appending(path: path)
    }

    static func data(_ path: String) throws -> Data {
        try Data(contentsOf: file(path))
    }

    /// The cases the web's own function wrote for one rule, e.g.
    /// `cases("relative-date/formatWhen", as: WhenCase.self)`; never none.
    static func cases<Case: Decodable>(_ rule: String, as: Case.Type) throws -> [Case] {
        let cases = try JSONDecoder().decode(Rule<Case>.self, from: data("rules/\(rule).json")).cases
        try #require(!cases.isEmpty, "\(rule) has no cases")
        return cases
    }
}

/// Contract fixtures, read and edited for a test.
enum Fixture {
    static func object(_ path: String) throws -> [String: Any] {
        try #require(JSONSerialization.jsonObject(with: Contract.data(path)) as? [String: Any])
    }

    static func decode<T: Decodable>(_ type: T.Type, _ path: String, edit: (inout [String: Any]) throws -> Void = { _ in }) throws -> T {
        try JSONDecoder().decode(T.self, from: data(path, edit: edit))
    }

    /// A contract fixture's bytes, edited.
    static func data(_ path: String, edit: (inout [String: Any]) throws -> Void = { _ in }) throws -> Data {
        var object = try object(path)
        try edit(&object)
        return try JSONSerialization.data(withJSONObject: object)
    }

    static func decode<T: Decodable>(_ type: T.Type, _ object: [String: Any]) throws -> T {
        try JSONDecoder().decode(type, from: JSONSerialization.data(withJSONObject: object))
    }

    /// The contract's member with these lists alone: no tickets and no
    /// planned rows, and `card` (its edits) for all of Continue watching.
    static func homeMe(
        watchlist: [Int] = [],
        watched: [Int] = [],
        started: [Int] = [],
        lines: [String: String] = [:],
        card: [String: Any]? = nil
    ) throws -> Data {
        try data("app/home-me/member.json") { object in
            var lane = object["continueWatching"] as? [String: Any] ?? [:]
            let first = (lane["items"] as? [[String: Any]])?.first ?? [:]
            lane["items"] = [first.merging(card ?? [:]) { $1 }]
            lane["count"] = 1
            lane["laneCount"] = 0
            object["continueWatching"] = card == nil ? NSNull() : lane
            object["hiddenIds"] = [Int]()
            object["inProgressIds"] = [Int]()
            object["sections"] = NSNull()
            object["spotlightLines"] = lines
            object["startedIds"] = started
            object["thisWeek"] = [Int]()
            object["watchedIds"] = watched
            object["watchlistIds"] = watchlist
        }
    }

    /// The contract's series answer with these circle states.
    static func seriesMe(circle states: [String]) throws -> SeriesMe {
        try decode(SeriesMe.self, "app/series-me/partway.json") { object in
            object["circle"] = states.enumerated().map { index, state in
                ["id": "p\(index)", "sharedCount": 3, "sharedLine": "3 shared series", "state": state, "username": "person\(index)"] as [String: Any]
            }
        }
    }

    static func markResult(_ name: String, edit: (inout [String: Any]) throws -> Void = { _ in }) throws -> SeriesMarkResult {
        try decode(SeriesMarkResult.self, "app/series-marks/\(name).json", edit: edit)
    }
}
