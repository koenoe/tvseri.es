import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Open wide, the Calendar while the sidebar closes and opens again,
    /// frame by frame for a look (`SNAPSHOT_DIR` only): the form swaps at
    /// once, no tiles flying from one column into three (owner, 11 Dec).
    @MainActor
    struct CalendarFormSwapCapture {
        @Test(.enabled(if: ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] != nil), arguments: [LibraryDestination.calendar, .history])
        func theSidebarFrameByFrame(_ page: LibraryDestination) async throws {
            let folder = try #require(ProcessInfo.processInfo.environment["SNAPSHOT_DIR"].map { URL(filePath: $0).appending(path: "toggle-\(page)") })
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let navigation = LibraryNavigation(selection: page)
            let view = LibrarySplitView(navigation: navigation, presenter: ProfilePresenter(session: session))
                .environment(model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { session.calendar != nil || page != .calendar }, limit: 600)
            await SnapshotWindow.frames(120)
            await SnapshotWindow.frames(30)
            for (pass, label) in ["close", "open"].enumerated() {
                withAnimation(.default) { navigation.toggleMenu() }
                for frame in 0..<24 {
                    try SnapshotWindow.draw(window).jpegData(compressionQuality: 0.6)?
                        .write(to: folder.appending(path: "\(pass)-\(label)-\(String(format: "%02d", frame)).jpg"))
                    await SnapshotWindow.frames(6)
                }
                await SnapshotWindow.frames(30)
            }
        }
    }
}
