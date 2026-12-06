import Foundation

/// The contract fixtures the server's tests write (`contract/app`), the
/// hand-written answers from a later server (`contract/app-future`) and the
/// rules the app replays (`contract/rules`), at the repo root, so both sides
/// test against the same files.
enum Contract {
    static var root: URL {
        ios.deletingLastPathComponent() // apps
            .deletingLastPathComponent() // repo root
            .appending(path: "contract")
    }

    /// TEMPORARY: the slice 2 fixtures, copied from the server branch
    /// (`feat/app-api-slice2`) until it merges and writes them to the root.
    /// A root file always wins; delete `apps/ios/contract-pending` then.
    static var pending: URL {
        ios.appending(path: "contract-pending")
    }

    private static var ios: URL {
        URL(filePath: #filePath)
            .deletingLastPathComponent() // Support
            .deletingLastPathComponent() // CoreTests
            .deletingLastPathComponent() // Tests
            .deletingLastPathComponent() // Core
            .deletingLastPathComponent() // ios
    }

    /// Every `.json` file for one endpoint, in `app` or `app-future`, from
    /// the root and the pending copy (the root's file wins by name).
    static func files(_ generation: String, _ endpoint: String) throws -> [URL] {
        var byName: [String: URL] = [:]
        for base in [pending, root] {
            let directory = base.appending(path: generation).appending(path: endpoint)
            let found = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
            for file in found where file.pathExtension == "json" {
                byName[file.lastPathComponent] = file
            }
        }
        return byName.values.sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    /// One fixture, e.g. `file("app/series/the-bear.json")`.
    static func file(_ path: String) -> URL {
        let atRoot = root.appending(path: path)
        return FileManager.default.fileExists(atPath: atRoot.path()) ? atRoot : pending.appending(path: path)
    }

    static func data(_ path: String) throws -> Data {
        try Data(contentsOf: file(path))
    }
}
