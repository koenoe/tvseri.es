import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Every Library page on a slow stack, in each pose: until its answer
    /// lands it is its placeholder, never its failed state (owner on the Duo,
    /// 9 Dec: pages said they hadn't loaded before their data came). A read
    /// the page calls off as it is re-hosted is no failure.
    @MainActor
    struct LibraryLoadingTests {
        @Test(arguments: [
            LibraryDestination?.none, .upNext, .watching, .watchlist, .calendar, .history, .circle, .year, .profile,
        ])
        func aSlowFirstLoadShowsThePlaceholderNeverTheFailedState(_ destination: LibraryDestination?) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn, latency: .milliseconds(700))
                await model.refresh()
                let session = ProfileSession(username: "alex")
                let navigation = LibraryNavigation(selection: destination)
                let root = LibrarySplitView(navigation: navigation, presenter: ProfilePresenter(session: session))
                    .environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }

                var failed: [String] = []
                func check() {
                    let errors: [(String, LoadError?)] = [
                        ("overview", session.overviewError), ("library", session.libraryError),
                        ("calendar", session.calendarError), ("history", session.historyError),
                        ("circle", session.circleError), ("stats", session.statsError),
                    ]
                    for (name, error) in errors where error != nil && !failed.contains(name) {
                        failed.append(name)
                    }
                }
                // Through the slow answer and past it, frame by frame.
                for _ in 0..<150 {
                    check()
                    await SnapshotWindow.frames(1)
                }
                #expect(failed.isEmpty, "\(pose.name) \(String(describing: destination)): \(failed) showed as failed while loading")
            }
        }
    }
}
