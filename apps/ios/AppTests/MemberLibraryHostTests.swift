import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A member's Library opens over the tab, from Home and from your
    /// Library, as the one split view at the root of the window. Pushed
    /// into a stack instead (10 Dec), it drew blank closed, lost its bar's
    /// height held tall, and open wide sat at x 328 beside your menu.
    @MainActor
    struct MemberLibraryHostTests {
        enum Origin: String, CaseIterable, CustomTestStringConvertible {
            case home, library

            var testDescription: String { rawValue }
        }

        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test(arguments: Origin.allCases)
        func aMembersLibraryFillsTheWindowAndBackLeavesYoursAsItWas(_ origin: Origin) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let yours = LibraryNavigation(selection: .circle)
                let members = MemberLibraries()
                let root: AnyView = switch origin {
                case .home: AnyView(HomeRoot().memberLibraries(members))
                case .library: AnyView(LibraryRoot(navigation: yours).memberLibraries(members))
                }
                let window = try SnapshotWindow.show(root.environment(model), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1200))

                SnapshotFrames.frames = [:]
                members.open("mara")
                try await Task.sleep(for: .milliseconds(1800))
                try save(window, name: "member-library-\(origin)-\(pose.name)")

                // The page's width: the Duo's bar takes the rest.
                let width = pose.size.width - pose.bar
                switch pose.name {
                case SnapshotWindow.closed.name:
                    // The root list, the page's whole width.
                    let list = try #require(SnapshotFrames.frames["library-sidebar"], "closed: no root list")
                    #expect(abs(list.minX) < 1 && list.width > width - 40, "closed: root list at \(list)")
                case SnapshotWindow.tall.name:
                    // The page, the menu away.
                    let identity = try #require(SnapshotFrames.frames["overview-identity"], "tall: no Overview")
                    #expect(identity.minX >= 0 && identity.maxX <= width, "tall: Overview at \(identity)")
                default:
                    // Their menu at the window's leading edge, not beside yours.
                    let sidebar = try #require(SnapshotFrames.frames["library-sidebar"], "wide: no menu")
                    #expect(sidebar.minX < 30, "wide: their menu at \(sidebar)")
                }

                members.close()
                try await Task.sleep(for: .milliseconds(800))
                #expect(members.isEmpty)
                #expect(yours.selection == .circle)
                #expect(yours.path.isEmpty)
            }
        }

        /// Signed out, a member's Library is their year alone: the one
        /// profile page the web serves everyone (`/u/[username]/stats`).
        @Test func signedOutAMembersLibraryIsTheirYearAlone() async throws {
            let model = DemoServices.model(.signedOut)
            await model.refresh()
            let members = MemberLibraries()
            let window = try SnapshotWindow.show(HomeRoot().memberLibraries(members).environment(model), in: .tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))

            SnapshotFrames.frames = [:]
            members.open("mara")
            try await Task.sleep(for: .milliseconds(1800))
            try save(window, name: "member-library-signed-out-tall")

            #expect(members.entries.last?.navigation.selection == .year)
            #expect(LibraryDestination.menu(signedIn: false) == [.year])
            #expect(SnapshotFrames.frames["stats-glance"] != nil, "no year drawn")
            #expect(SnapshotFrames.frames["overview-identity"] == nil, "the Overview drawn signed out")
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try SnapshotWindow.draw(window).pngData()?.write(to: folder.appending(path: "\(name).png"))
        }
    }
}
