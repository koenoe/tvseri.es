import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Sheet actions live in the sheet's system bar (ACTION-AUDIT OV6, OV9):
    /// the Episode sheet pages with one system ‹ › group, as the Calendar
    /// does, and I'm up to… has no Cancel of its own beside Close.
    @MainActor
    struct SheetToolbarTests {
        private static let tulsaKing = 153_312

        @Test func theEpisodeSheetPagesWithTwoBarItems() async throws {
            let window = try SnapshotWindow.show(Self.page(sheet: .episode(Episode.Ref(seasonNumber: 1, episodeNumber: 2)), mode: .signedOut), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            let both = {
                let labels = ToolbarItems.shown(in: window).map(\.label)
                return labels.contains("Previous episode") && labels.contains("Next episode")
            }
            #expect(await SnapshotWindow.frames(until: both, limit: 300), "\(ToolbarItems.describe(window))")
        }

        @Test func upToHasNoCancelBesideClose() async throws {
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(Self.page(sheet: .upTo(), mode: .signedIn), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Close", in: window) != nil }, limit: 300), "the sheet never opened")
            await SnapshotWindow.frames(10)
            #expect(AccessibilityTree.element(labelled: "Cancel", in: window) == nil, "an inline Cancel")
        }

        private static func page(sheet: SeriesSheet, mode: DemoServices.Mode) -> some View {
            NavigationStack {
                SeriesScreen(id: tulsaKing)
            }
            .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: sheet))
            .environment(DemoServices.model(mode))
        }
    }
}
