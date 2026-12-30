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
        @Test(arguments: SnapshotWindow.all)
        func theStripSaysTheRunAndOpensItsPass(_ pose: SnapshotWindow.Pose) async throws {
            let me = try JSONDecoder().decode(HomeMe.self, from: Data(DemoContract.answer("home-me/member-first-sync").utf8))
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
            let element = try #require(found, "\(pose.name): no strip saying \(title), \(line)")
            _ = await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "home-sync-strip-\(pose.name)")
            _ = element.accessibilityActivate()
            await SnapshotWindow.frames(2)
            #expect(opened == [.connectedApp(service: strip.service)], "\(pose.name): the strip opened \(opened)")
        }

        /// Once done its × takes it away; while it runs there is none
        @Test(arguments: [true, false], [true, false])
        func onceDoneItsCloseTakesItAway(_ done: Bool, _ alone: Bool) async throws {
            var answer = try #require(try JSONSerialization.jsonObject(with: Data(DemoContract.answer("home-me/member-first-sync").utf8)) as? [String: Any])
            var made = try #require(answer["syncStrip"] as? [String: Any])
            made["kind"] = done ? "first-done" : "running"
            made["running"] = done ? NSNull() : Date.now.timeIntervalSince1970 * 1000
            answer["syncStrip"] = made
            if alone { answer["continueWatching"] = NSNull() }
            let body = TestPictures.here(String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self))
            let book = DemoBook()
            book["/api/app/home/me"] = body
            let model = DemoServices.model(.signedIn, book: book)
            await model.refresh()
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            let title = try #require(made["title"] as? [[String: Any]]).compactMap { $0["text"] as? String }.joined()
            let strip = { AccessibilityTree.first(in: window) { $0.contains(title) } }
            #expect(await SnapshotWindow.frames(until: { strip() != nil }, limit: 300), "no strip")
            _ = await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "home-strip-\(done ? "done" : "running")\(alone ? "-alone" : "")")
            let close = AccessibilityTree.first(in: window) { $0 == "Close" }
            #expect((close != nil) == done)
            guard let close else { return }
            _ = close.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { strip() == nil }, limit: 60), "the strip stayed")
        }

        /// Home left on screen follows the run to its end by itself (owner,
        /// 28 Dec: the sync done, Home still at "0 episodes so far"): its
        /// first read again comes 5 s after the start, as the web's
        @Test func homeFollowsTheRunToItsEnd() async throws {
            var answer = try #require(try JSONSerialization.jsonObject(with: Data(DemoContract.answer("home-me/member-first-sync").utf8)) as? [String: Any])
            var strip = try #require(answer["syncStrip"] as? [String: Any])
            func body(_ line: String) throws -> String {
                strip["line"] = [["at": NSNull(), "kind": "strong", "text": line]]
                answer["syncStrip"] = strip
                return TestPictures.here(String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self))
            }
            strip["running"] = Date.now.timeIntervalSince1970 * 1000
            let book = DemoBook()
            book["/api/app/home/me"] = try body("0 episodes so far")
            let model = DemoServices.model(.signedIn, book: book)
            await model.refresh()
            AccessibilityTree.enable()
            // A test window supplies no active scene for the foreground poll.
            let home = HomeRoot().environment(model).environment(\.scenePhase, .active)
            let window = try SnapshotWindow.show(home, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            let says = { (words: String) in AccessibilityTree.first(in: window) { $0.contains(words) } != nil }
            #expect(await SnapshotWindow.frames(until: { says("0 episodes so far") }, limit: 300), "no strip")

            strip["kind"] = "first-done"
            strip["running"] = NSNull()
            book["/api/app/home/me"] = try body("148 episodes from 12 series")
            #expect(await SnapshotWindow.frames(until: { says("148 episodes from 12 series") }, limit: 900), "Home never read the run's end")
            #expect(!says("0 episodes so far"))
        }

        /// The title wraps to a second line, never cut (18 Dec: "Netflix is
        /// bringing in your hist…" on a phone), the strip still 116 high;
        /// larger type makes it taller
        @Test(arguments: ["Netflix", "BBC iPlayer", "Paramount+"], [DynamicTypeSize.large, .xxxLarge, .accessibility3])
        func theTitleWrapsAndIsNeverCut(_ name: String, _ typeSize: DynamicTypeSize) async throws {
            let pose = SnapshotWindow.closed
            var answer = try #require(try JSONSerialization.jsonObject(with: Data(DemoContract.answer("home-me/member-first-sync").utf8)) as? [String: Any])
            var made = try #require(answer["syncStrip"] as? [String: Any])
            var words = try #require(made["title"] as? [[String: Any]])
            words[0]["text"] = name
            made["title"] = words
            let poster = try #require((made["posters"] as? [[String: Any]])?.first)
            made["posters"] = (1...4).map { poster.merging(["seriesId": $0]) { $1 } }
            answer["syncStrip"] = made
            let body = TestPictures.here(String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self))
            let strip = try #require(try JSONDecoder().decode(HomeMe.self, from: Data(body.utf8)).syncStrip)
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
            SnapshotPNG.save(window, as: "home-strip-\(name)-\(typeSize)")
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
    }
}
