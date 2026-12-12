import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Series and Person place Share the same way (ACTION-AUDIT §0, SP2,
    /// PE2): one shared item, on the bar from the first frame, disabled
    /// until the page knows its link. Each has Share first after Back, then
    /// its own: Series its ⋯, Person its Filter (PE3; owner, 11 Dec).
    @MainActor
    struct ShareToolbarTests {
        private static let cranston = 17_419
        private static let tulsaKing = 153_312

        @Test func personHasShareFromTheFirstFrameDisabledWhileLoading() async throws {
            let window = try SnapshotWindow.show(Self.person(.loading), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(3)
            #expect(ToolbarItems.enabled("Share", in: window) == false, "loading: \(ToolbarItems.describe(window))")
        }

        @Test func personsShareTurnsOnOnceLoaded() async throws {
            let window = try SnapshotWindow.show(Self.person(.signedOut), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Share", in: window) == true }, limit: 300), "loaded: \(ToolbarItems.describe(window))")
        }

        /// Person's credit filter is the bar's Filter (PE3), after Share as
        /// the series page's ⋯ is (owner, 11 Dec), never a pill rail in the page.
        @Test func personsCreditFilterIsTheBarsFilter() async throws {
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(Self.person(.signedOut), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 300), "\(ToolbarItems.describe(window))")
            #expect(ToolbarItems.enabled("Share", in: window) == true, "\(ToolbarItems.describe(window))")
            let labels = ToolbarItems.shown(in: window).map(\.label)
            let share = try #require(labels.firstIndex(of: "Share"), "\(labels)")
            let filter = try #require(labels.firstIndex(of: "Filter"), "\(labels)")
            #expect(share < filter, "Share first after Back: \(labels)")
            #expect(AccessibilityTree.element(labelled: "Filter series", in: window) == nil, "a filter rail in the page")
        }

        @Test func seriesHasShareThenMoreActionsFromTheFirstFrame() async throws {
            let window = try SnapshotWindow.show(Self.series(.loading), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(3)
            let labels = ToolbarItems.shown(in: window).map(\.label)
            #expect(labels.contains("Share"), "loading: \(ToolbarItems.describe(window))")
            #expect(labels.contains { $0.hasPrefix("More actions") }, "loading: \(ToolbarItems.describe(window))")
        }

        private static func person(_ mode: DemoServices.Mode) -> some View {
            NavigationStack {
                PersonScreen(route: PersonRoute(id: cranston))
                    .seriesNavigation()
            }
            .environment(DemoServices.model(mode))
        }

        private static func series(_ mode: DemoServices.Mode) -> some View {
            NavigationStack {
                SeriesScreen(id: tulsaKing)
            }
            .environment(DemoServices.model(mode))
        }
    }
}
