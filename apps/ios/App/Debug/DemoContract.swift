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
}
#endif
