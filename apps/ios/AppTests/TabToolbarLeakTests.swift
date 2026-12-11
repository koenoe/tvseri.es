import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A tab's toolbar items exist only while that tab is on show (owner on
    /// the Duo, 11 Dec: Your year's Filter and Share stayed in the vertical
    /// bar over Home, and did nothing). A tab the viewer left keeps its
    /// stack and its bar items, live, and the Duo's vertical bar showed
    /// them; a test window draws no vertical bar, so the check is the bar
    /// items each tab's controllers hold.
    @MainActor
    struct TabToolbarLeakTests {
        /// Every Library page with its own actions, and an item each shows.
        nonisolated static let pages: [(LibraryDestination, String)] = [
            (.overview, " menu"),
            (.calendar, "Today"),
            (.watching, "Filter"),
            (.history, "Filter"),
            (.circle, "Find people"),
            (.year, "Filter"),
        ]

        @Test(arguments: pages)
        func homeHoldsNoneOfTheLibrarysItems(_ page: LibraryDestination, _ label: String) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let root = ShellView(initialTab: .library, initialLibrary: page).environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                let shown = { ToolbarItems.shown(in: window).contains { $0.label.contains(label) } }
                #expect(await SnapshotWindow.frames(until: shown, limit: 400), "\(page) \(pose.name): no \(label) on the page: \(ToolbarItems.describe(window))")

                ShellTabs.select("Home", in: window)
                #expect(await SnapshotWindow.frames(until: { ShellTabs.selected(in: window) == "Home" }, limit: 120), "\(page) \(pose.name): Home never showed")
                await SnapshotWindow.frames(20)
                let home = try #require(ShellTabs.controller(in: window)?.selectedViewController)
                let homeItems = ToolbarItems.shown(under: home).map(\.label)
                #expect(homeItems.isEmpty, "\(page) \(pose.name): Home's bar holds \(homeItems)")
                let leaked = ShellTabs.hiddenTabsItems(in: window)
                #expect(leaked.isEmpty, "\(page) \(pose.name): a tab not on show holds \(leaked)")

                // Back on the Library, the page's items are there again.
                ShellTabs.select("Library", in: window)
                #expect(await SnapshotWindow.frames(until: shown, limit: 400), "\(page) \(pose.name): \(label) didn't come back with the Library: \(ToolbarItems.describe(window))")
            }
        }
    }
}
