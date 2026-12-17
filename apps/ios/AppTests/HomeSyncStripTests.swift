import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Home's first-sync strip (spec §1.5): both lines in the server's
    /// words, the count beside the posters landed, and a press opens that
    /// service's pass on Connected apps.
    @MainActor
    struct HomeSyncStripTests {
        @Test(arguments: ["closed", "tall", "wide"])
        func theStripSaysTheRunAndOpensItsPass(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let me = try JSONDecoder().decode(HomeMe.self, from: Self.contract("home-me/member-first-sync.json"))
            let strip = try #require(me.syncStrip)
            var opened: [HomeMe.SyncNote.Destination] = []
            let model = DemoServices.model(.signedIn)
            let section = ContinueWatchingSection(continueWatching: me.continueWatching, syncStrip: strip, onOpenSyncNote: { opened.append($0) })
                .frame(maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))
                .environment(model)
            let window = try SnapshotWindow.show(section, in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let title = strip.title.map(\.text).joined()
            let line = strip.line.map(\.text).joined()
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window) { $0.contains(title) && $0.contains(line) }
                return found != nil
            }, limit: 300)
            let element = try #require(found, "\(poseName): no strip saying \(title), \(line)")
            _ = await SnapshotWindow.settle()
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "home-sync-strip-\(poseName).png"))
            }
            _ = element.accessibilityActivate()
            await SnapshotWindow.frames(2)
            #expect(opened == [.connectedApp(service: strip.service)], "\(poseName): the strip opened \(opened)")
        }

        private static func contract(_ path: String) throws -> Data {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try Data(contentsOf: file)
        }
    }
}
