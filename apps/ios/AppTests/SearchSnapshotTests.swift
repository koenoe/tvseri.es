import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Search's card per Duo pose on the demo stack, without the keyboard
    /// (a test window's keyboard and safe area disagree held tall and open
    /// wide, `SearchKeyboardRideTests`): Recent, a series and a person
    /// ("jeremy"), a member ("@nina") and the same handle signed out. For the type audit's
    /// before and after pairs. Writes to `SNAPSHOT_DIR`; skipped without it,
    /// never gating a run.
    @MainActor
    struct SearchSnapshotTests {
        @Test(.enabled(if: SnapshotPNG.folder != nil), arguments: ["recent", "jeremy", "@nina", "@nina signed out"])
        func theCardPerPose(_ shown: String) async throws {
            let signedOut = shown.hasSuffix(" signed out")
            let query = shown.replacing(" signed out", with: "")
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(signedOut ? .signedOut : .signedIn)
                await model.refresh()
                let search = try SearchState.fresh()
                search.shouldFocusOnOpen = false
                search.recordOpened(id: 136_315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
                search.recordOpened(id: 1396, title: "Breaking Bad", poster: "", year: "2008", from: .home, priorDepth: 0)
                search.open(focus: false)
                if query != "recent" {
                    search.session.query = query
                    search.session.submitImmediately(model: model)
                    await search.session.settle()
                }
                let root = SearchOverlay(search: search, onOpen: { _ in })
                    .environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .seconds(1))
                let name = query == "recent" ? "recent" : signedOut ? "signed-out" : query.hasPrefix("@") ? "member" : "results"
                SnapshotPNG.save(window, as: "search-\(name)-\(pose.name)")
            }
        }
    }
}
