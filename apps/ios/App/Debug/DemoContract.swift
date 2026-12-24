#if DEMO
import Foundation

/// The App API's answers as the website's own tests write them (`contract/app`),
/// so the demo, the snapshots and the UI tests draw what the server answers.
/// The project bundles the folder in Debug and Profile; Release leaves it out
/// (`EXCLUDED_SOURCE_FILE_NAMES`), as it does this file.
nonisolated enum DemoContract {
    /// - Parameter fixture: the endpoint's folder and the case, "person/degus".
    static func answer(_ fixture: String) -> String {
        guard let url = Bundle.main.url(forResource: "contract/app/\(fixture)", withExtension: "json"),
              let answer = try? String(contentsOf: url, encoding: .utf8)
        else { fatalError("no contract/app/\(fixture).json in this build") }
        return answer
    }

    /// The case, but for what `change` does to it.
    static func answer(_ fixture: String, _ change: (inout [String: Any]) -> Void) -> String {
        edited(answer(fixture), change)
    }

    static func edited(_ json: String, _ change: (inout [String: Any]) -> Void) -> String {
        guard var object = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return json }
        change(&object)
        guard let data = try? JSONSerialization.data(withJSONObject: object, options: .withoutEscapingSlashes) else { return json }
        return String(decoding: data, as: UTF8.self)
    }
}

nonisolated extension URL {
    /// The first value of a query item with this name.
    func queryItem(_ name: String) -> String? {
        URLComponents(url: self, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == name }?.value
    }
}
#endif
