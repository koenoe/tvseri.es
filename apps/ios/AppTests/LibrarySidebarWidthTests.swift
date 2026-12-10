import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library's sidebar column: open wide the system's own 320, which
    /// no column width moves (owner, 10 Dec: kept), so nothing may assume
    /// more; held tall the 400 it asks for, sliding over the page.
    @MainActor
    struct LibrarySidebarWidthTests {
        @Test func theSidebarIsItsColumnsWidth() async throws {
            for (pose, width) in [(SnapshotWindow.wide, LibrarySidebarSurface.systemSidebarWidth), (SnapshotWindow.tall, LibrarySidebarSurface.slideOverColumn)] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: .overview)
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1200))
                if pose.name == "tall" {
                    navigation.columnVisibility = .all
                    try await Task.sleep(for: .milliseconds(1000))
                }
                let sidebar = try #require(SnapshotFrames.frames["library-sidebar"])
                let column = sidebar.width + 2 * Spacing.s8
                #expect(abs(column - width) < 1, "\(pose.name): the sidebar column is \(column) pt wide")
            }
        }
    }
}
