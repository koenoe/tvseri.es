import Foundation

/// The contract fixtures the server's tests write (`contract/app`) and the
/// hand-written answers from a later server (`contract/app-future`).
///
/// TEMPORARY: until the server half (branch ios/slice0-server) merges, its
/// fixtures are copied into `TemporaryContract/` beside this file (from its
/// commit 41537452e). Once `contract/` exists at the repo root it is used
/// instead, and `TemporaryContract/` should be deleted.
enum Contract {
    static var root: URL {
        let repoContract = URL(filePath: #filePath)
            .deletingLastPathComponent() // Support
            .deletingLastPathComponent() // CoreTests
            .deletingLastPathComponent() // Tests
            .deletingLastPathComponent() // Core
            .deletingLastPathComponent() // ios
            .deletingLastPathComponent() // apps
            .deletingLastPathComponent() // repo root
            .appending(path: "contract")
        if FileManager.default.fileExists(atPath: repoContract.path()) {
            return repoContract
        }
        return URL(filePath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appending(path: "TemporaryContract")
    }

    /// Every `.json` file for one endpoint, in `app` or `app-future`.
    static func files(_ generation: String, _ endpoint: String) throws -> [URL] {
        let directory = root.appending(path: generation).appending(path: endpoint)
        return try FileManager.default
            .contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "json" }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }
}
