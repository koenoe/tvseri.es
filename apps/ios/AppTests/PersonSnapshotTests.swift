import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The person page per Duo pose on the demo stack's answers (the contract
    /// fixtures): Bryan Cranston signed in and out, the page loading, a sparse
    /// person (Degus: no Known for, Career or Awards) and Cranston with Wikidata
    /// down (no family, no awards). The whole page scrolled a screen at a time
    /// and stitched (`person-<case>-<pose>-full.png`), for the board-vs-build
    /// pairs. Writes to `SNAPSHOT_DIR`; skipped without it, never gating a run.
    @MainActor
    @Suite struct PersonSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let cranston = 17_419

        @Test(.enabled(if: folder != nil), arguments: ["signed-in", "signed-out", "sparse", "wikidata-down"])
        func thePageScrolledThroughPerPose(_ name: String) async throws {
            let (id, mode): (Int, DemoServices.Mode) = switch name {
            case "signed-in": (Self.cranston, .signedIn)
            case "sparse": (DemoPersonData.degusID, .signedIn)
            case "wikidata-down": (DemoPersonData.wikidataDownID, .signedOut)
            default: (Self.cranston, .signedOut)
            }
            let folder = try Self.output()
            for pose in SnapshotWindow.all {
                let window = try SnapshotWindow.show(Self.page(id, mode: mode), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .seconds(1.5))
                let screens = try await PageScroll.screens(of: window)
                try #require(PageScroll.stitch(screens, width: pose.size.width).pngData())
                    .write(to: folder.appending(path: "person-\(name)-\(pose.name)-full.png"))
            }
        }

        /// Open wide, the page in a column narrower than the window, as the
        /// Library's detail beside its panel (~631): the window's fold still
        /// comes down the environment, so the head and Series must stack
        /// rather than squeeze a second pane to ~100.
        @Test(.enabled(if: folder != nil))
        func thePageInTheLibrarysDetailColumnOpenWide() async throws {
            let folder = try Self.output()
            let pose = SnapshotWindow.wide
            let column = Self.page(Self.cranston, mode: .signedIn)
                .frame(width: 631)
                .frame(maxWidth: .infinity, alignment: .trailing)
            let window = try SnapshotWindow.show(column, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1.5))
            let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
            let screens = try await PageScroll.screens(of: window, scrollView: scroll)
            try #require(PageScroll.stitch(screens, width: pose.size.width).pngData())
                .write(to: folder.appending(path: "person-library-column-wide-full.png"))
        }

        @Test(.enabled(if: folder != nil))
        func theLoadingPagePerPose() async throws {
            let folder = try Self.output()
            for pose in SnapshotWindow.all {
                let window = try SnapshotWindow.show(Self.page(Self.cranston, mode: .loading), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .seconds(1))
                try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "person-loading-\(pose.name).png"))
            }
        }

        private static func output() throws -> URL {
            let folder = URL(filePath: try #require(folder))
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            return folder
        }

        private static func page(_ id: Int, mode: DemoServices.Mode) -> some View {
            NavigationStack {
                PersonScreen(route: PersonRoute(id: id))
                    .toolbarVisibility(.hidden, for: .navigationBar)
                    .seriesNavigation()
            }
            .environment(DemoServices.model(mode))
        }
    }
}
