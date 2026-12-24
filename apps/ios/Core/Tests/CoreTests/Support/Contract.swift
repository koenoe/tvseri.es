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
