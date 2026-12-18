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

        /// The title wraps to a second line, never cut (18 Dec: "Netflix is
        /// bringing in your hist…" on a phone), the strip still 116 high;
        /// larger type makes it taller
        @Test(arguments: ["Netflix", "BBC iPlayer", "Paramount+"], [DynamicTypeSize.large, .xxxLarge, .accessibility3])
        func theTitleWrapsAndIsNeverCut(_ name: String, _ typeSize: DynamicTypeSize) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            var answer = try #require(try JSONSerialization.jsonObject(with: Self.contract("home-me/member-first-sync.json")) as? [String: Any])
            var made = try #require(answer["syncStrip"] as? [String: Any])
            var words = try #require(made["title"] as? [[String: Any]])
            words[0]["text"] = name
            made["title"] = words
            let poster = try #require((made["posters"] as? [[String: Any]])?.first)
            made["posters"] = (1...4).map { poster.merging(["seriesId": $0]) { $1 } }
            answer["syncStrip"] = made
            let body = TestPictures.here(String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self))
            let strip = try #require(try JSONDecoder().decode(HomeMe.self, from: Data(body.utf8)).syncStrip)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(
                ContinueWatchingSection(continueWatching: nil, syncStrip: strip)
                    .frame(maxHeight: .infinity, alignment: .top)
                    .background(Color(.ground))
                    .environment(\.dynamicTypeSize, typeSize)
                    .environment(DemoServices.model(.signedIn)),
                in: pose
            )
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { SnapshotFrames.frames["home-sync-strip"] != nil }, limit: 300)
            _ = await SnapshotWindow.settle()
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "home-strip-\(name)-\(typeSize).png"))
            }
            let box = try #require(SnapshotFrames.frames["home-sync-strip"])
            let title = try #require(SnapshotFrames.frames["home-sync-title"])
            let line = try #require(SnapshotFrames.frames["home-sync-line"])
            #expect(box.contains(title) && box.contains(line) && title.maxY <= line.minY, "\(title) and \(line) in \(box)")
            // At least the lines its whole words need in that width
            let font = KitFont.uiFont(face: .inter, size: 14, weight: .regular, textStyle: KitFont.bodySm.spec(wide: false).textStyle, typeSize: typeSize, legibility: nil)
            let length = (strip.title.map(\.text).joined() as NSString).size(withAttributes: [.font: font]).width
            let lines = (length / title.width).rounded(.up)
            #expect(title.height >= lines * font.lineHeight - 1, "cut: \(lines) lines' words in \(title)")
            if typeSize == .large {
                #expect(abs(box.height - 116) <= 0.5, "\(box.height) high")
                #expect(title.height <= 37)
            }
        }

        private static func contract(_ path: String) throws -> Data {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try Data(contentsOf: file)
        }
    }
}
