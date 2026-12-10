import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library tab in the three poses, from one model each: the hub (the
    /// root list collapsed, the menu beside Up next open wide), Up next as a
    /// page, and one shelf's screen. `SNAPSHOT_DIR` keeps the PNGs.
    @MainActor
    struct LibrarySnapshotTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test(arguments: [
            ("library-hub", LibraryDestination?.none),
            ("library-upnext", LibraryDestination?.some(.upNext)),
            ("library-watching", LibraryDestination?.some(.watching)),
            ("library-finished", LibraryDestination?.some(.finished)),
            ("library-calendar", LibraryDestination?.some(.calendar)),
        ])
        func theLibraryRendersInEveryPose(_ name: String, _ selection: LibraryDestination?) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: selection)
                let root = LibraryRoot(navigation: navigation).environment(model)

                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1500))

                // Folding never drops the place: the model above the split view holds it.
                #expect(navigation.selection == selection)
                #expect(navigation.compactColumn == (selection == nil ? .sidebar : .detail))
                // Held tall the page shows first, the menu put away.
                if pose.name == "tall" {
                    #expect(navigation.columnVisibility == .detailOnly)
                }

                let image = SnapshotWindow.draw(window)
                #expect(image.size == pose.size)
                let png = try #require(image.pngData())
                #expect(!png.isEmpty)
                if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try png.write(to: folder.appending(path: "\(name)-\(pose.name).png"))
                }
            }
        }

        /// Held tall, the menu opened as soon as the page appears stays open:
        /// nothing puts the pose's form back behind the viewer (9 Dec: a
        /// re-adopt a beat after appearing closed it again).
        @Test func heldTallOpeningTheMenuStraightAfterAppearingKeepsItOpen() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames { navigation.layout == .slideOver })
            navigation.columnVisibility = .all
            await SnapshotWindow.frames(60)
            #expect(navigation.isMenuOverPage)
        }

        /// Unfolding from closed to held tall shows the page with the menu
        /// put away: the split view's compact-to-regular change writes
        /// nothing that opens it.
        @Test func unfoldingToHeldTallKeepsTheMenuPutAway() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .upNext)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames { navigation.layout == .collapsed })
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.tall.size)
            #expect(await SnapshotWindow.frames { navigation.layout == .slideOver })
            await SnapshotWindow.frames(60)
            #expect(navigation.columnVisibility == .detailOnly)
            #expect(!navigation.isMenuOverPage)
        }

        /// Held tall, the system's toggle slides the menu over the page.
        @Test func heldTallTheMenuSlidesOverThePage() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .watching)
            let root = LibraryRoot(navigation: navigation).environment(model)
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))
            navigation.columnVisibility = .all
            try await Task.sleep(for: .milliseconds(800))
            #expect(navigation.isMenuOverPage)
            let png = try #require(SnapshotWindow.draw(window).pngData())
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try png.write(to: folder.appending(path: "library-tall-menu-tall.png"))
            }
            navigation.select(.finished)
            #expect(!navigation.isMenuOverPage)
        }
    }
}
