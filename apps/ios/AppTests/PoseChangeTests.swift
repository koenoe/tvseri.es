import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Folding is a layout change, not a reload (DESIGN.md, One view tree across
    /// poses): Home and the series page are shown closed, the window then opens
    /// wide and folds back, and the demo stack must hear no second request.
    @MainActor
    struct PoseChangeTests {
        enum Screen: CaseIterable, Sendable {
            case home, series
        }

        @Test(arguments: Screen.allCases)
        func aPoseChangeReloadsNothing(_ screen: Screen) async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedOut, log: log))
            let root = Group {
                switch screen {
                case .home: HomeRoot()
                case .series: NavigationStack { SeriesScreen(id: 136_315) }
                }
            }
            .environment(model)
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(2))
            let loaded = log.all
            #expect(!loaded.isEmpty, "the screen never asked for its answer")

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .seconds(1))
            }

            #expect(log.all == loaded, "folding asked the server again: \(log.all.dropFirst(loaded.count))")
        }

        @Test func watchHistoryHandsOffCleanlyFromTallToWide() async throws {
            await SnapshotArtwork.recorded(DemoRecordedSeries.stick)
            let model = DemoServices.model(.signedOut)
            let root = NavigationStack {
                SeriesScreen(id: DemoRecordedSeries.stickID).toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: .history(season: nil)))
            .environment(model)

            let window = try SnapshotWindow.show(root, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1.5))
            #expect(window.rootViewController?.presentedViewController != nil, "expected WatchHistorySheet in Held Tall")

            window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .seconds(1))
            #expect(window.rootViewController?.presentedViewController == nil, "expected UIKit sheet dismissed when rotated Open Wide")

            window.frame = CGRect(origin: .zero, size: SnapshotWindow.tall.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .seconds(1))
            #expect(window.rootViewController?.presentedViewController != nil, "expected WatchHistorySheet to reopen when rotated back to Held Tall")

            // Folded, it is the page's card: UIKit's sheet goes first.
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .seconds(1))
            #expect(window.rootViewController?.presentedViewController == nil, "expected the sheet gone when folded closed")

            // And unfolded again, the sheet once more.
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.tall.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .seconds(1))
            #expect(window.rootViewController?.presentedViewController != nil, "expected WatchHistorySheet back when unfolded to Held Tall")
        }
    }
}
