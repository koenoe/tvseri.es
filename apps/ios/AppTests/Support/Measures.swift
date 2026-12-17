import Foundation

/// Numbers beside the screenshots, for the report: one line each in the
/// run's `measures.txt`.
enum Measures {
    static func record(_ line: String) {
        guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
        let file = URL(filePath: folder).appending(path: "measures.txt")
        let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
        try? (old + line + "\n").write(to: file, atomically: true, encoding: .utf8)
    }
}
