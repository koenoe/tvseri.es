import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What an opened pass keeps, lets go of and never mixes up with the
    /// next one: a fold, a slow disconnect, Settings closed over it.
    @MainActor
    struct PassStateTests {
        private static let list = "/api/app/me/connections"

        private struct Stage {
            let window: UIWindow
            let ids: [String]
            let stack: SettingsStack
            let book: DemoBook
            let log: RequestLog
            /// The Settings on screen's own
            @MainActor var flight: PassFlightDriver {
                get throws {
                    let latest = PassFlightDriver.latest
                    return try #require(latest)
                }
            }
        }

        /// Settings on Connected apps with `cards`, over the contract's page
        private static func show(_ cards: [[String: Any]], pose poseName: String = "closed", gates: [DemoGate] = [], review: Bool = false, plex: String? = nil) async throws -> Stage {
            SnapshotFrames.frames = [:]
            let ids = cards.compactMap { $0["id"] as? String }
            let book = DemoBook()
            book[list] = try page(cards, plex: plex)
            var whole = try PassFramesTests.json("connection-detail/live.json")
            if review { whole["review"] = try PassFramesTests.json("connection-detail/review.json")["review"] }
            let detail = try PassFramesTests.text(whole)
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log, gates: gates, answers: Dictionary(uniqueKeysWithValues: ids.map { ("\(list)/\($0)", detail) }), book: book))
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let stack = SettingsStack(SettingsPlace(navigation: navigation))
            let window = try SnapshotWindow.show(SettingsHost(stack: stack)
                // A window of a test's own tells SwiftUI no phase
                .environment(\.scenePhase, .active)
                .environment(model), in: pose)
            AccessibilityTree.enable()
            let last = cards.last { $0["state"] as? String != "none" }.flatMap { $0["id"] as? String }.map { "pass-\($0)" } ?? "connected-apps"
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames[last] != nil }, limit: 300)
            _ = await SnapshotWindow.settle()
            // The covered ones are heads alone until the screen has come to
            // rest (a sheet's slide is no frame of its own)
            let linked = cards.filter { $0["state"] as? String != "none" }.compactMap { $0["id"] as? String }
            let made = await SnapshotWindow.frames(until: { linked.allSatisfy { (SnapshotFrames.frames["pass-\($0)"]?.height ?? 0) > 100 } }, limit: 300)
            #expect(made, "a pass without its face")
            return Stage(window: window, ids: ids, stack: stack, book: book, log: log)
        }

        private static func page(_ cards: [[String: Any]], plex: String? = nil) throws -> String {
            var page = try PassFramesTests.json("connections/none.json")
            let linked = cards.filter { $0["state"] as? String != "none" }.compactMap { $0["id"] as? String }
            page["cards"] = cards
            if let plex { page["plex"] = try PassFramesTests.json("connections/\(plex).json")["plex"] }
            page["wallet"] = ["front": NSNull(), "order": linked] as [String: Any]
            return try PassFramesTests.text(page)
        }

        /// The contract's card in `file` as the `index`th service
        private static func card(_ file: String, as index: Int) throws -> [String: Any] {
            let page = try PassFramesTests.json("connections/none.json")
            let ids = (page["cards"] as? [[String: Any]] ?? []).compactMap { $0["id"] as? String }
            let source = try #require((PassFramesTests.json("connections/\(file).json")["cards"] as? [[String: Any]])?.first { $0["state"] as? String != "none" })
            return PassFramesTests.retarget(source, to: page, ids[index])
        }

        private static func rest(_ flight: PassFlightDriver, on id: String?) async {
            await SnapshotWindow.frames(until: { flight.settled == id && !flight.isBusy && flight.target == id }, limit: 240)
            await SnapshotWindow.frames(6)
        }

        private static func press(_ label: String, in window: UIWindow) async throws {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window) { $0 == label }
                return found != nil
            }, limit: 200)
            #expect(ToolbarItems.press(try #require(found, "no \(label)"), in: window), "\(label) can't be pressed")
        }

        /// The window becomes `pose`, and Settings with it: the same one
        private static func fold(_ window: UIWindow, to poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let before = try #require(PassFlightDriver.latest)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.layoutIfNeeded()
            _ = await SnapshotWindow.settle()
            #expect(PassFlightDriver.latest === before, "\(poseName): Settings was made anew")
        }

        /// The opened page's scroll: what can be scrolled nearest the window's
        /// middle right, the list under it left out (`UnderPasses`)
        private static func pageScroll(_ window: UIWindow, _ poseName: String) throws -> UIScrollView {
            let at = CGPoint(x: poseName == "wide" ? 700 : 200, y: 450)
            var found: [UIScrollView] = []
            func walk(_ view: UIView) {
                if let scroll = view as? UIScrollView, scroll.isScrollEnabled, scroll.convert(scroll.bounds, to: nil).contains(at) { found.append(scroll) }
                view.subviews.forEach(walk)
            }
            walk(window.rootViewController?.presentedViewController?.view ?? window)
            return try #require(found.first)
        }

        // MARK: Let go

        /// Left, Settings' driver goes with it, and all it holds (18 Dec:
        /// Settings' turn and the bar's Sync now each kept it)
        @Test func settingsLeavesNothingBehind() async throws {
            var card = try Self.card("linked", as: 0)
            card["syncNow"] = "Sync now"
            let stage = try await Self.show([card, try Self.card("linked", as: 1)], pose: "tall")
            defer { stage.window.isHidden = true }
            weak var gone: PassFlightDriver?
            do {
                let flight = try stage.flight
                gone = flight
                flight.turn(to: stage.ids[0])
                await Self.rest(flight, on: stage.ids[0])
                #expect(flight.bar.sync != nil, "no Sync now in the bar: this checks half")
            }
            stage.stack.path = NavigationPath()
            await SnapshotWindow.frames(until: { gone == nil }, limit: 300)
            #expect(gone == nil, "Settings is still in memory")
        }

        // MARK: A fold

        /// Folded or turned, the opened pass goes on where it was: the same
        /// block at the top, the day still picked. A form where the page
        /// fits loses neither: the next one has the place again
        @Test(arguments: [(90.0, false), (200.0, true)])
        func aFoldKeepsThePagesPlaceAndTheDay(_ offset: Double, _ review: Bool) async throws {
            let cards = try (0..<3).map { try Self.card("linked", as: $0) }
            let stage = try await Self.show(cards, review: review)
            defer { stage.window.isHidden = true }
            let id = stage.ids[1], day = WeekBars.key(of: .now)
            do {
                let flight = try stage.flight
                flight.turn(to: id)
                await Self.rest(flight, on: id)
                flight.press(day: day)
            }
            _ = await SnapshotWindow.settle()
            var was: PassScroll?
            for poseName in ["closed", "tall", "wide", "closed"] {
                if was != nil { try await Self.fold(stage.window, to: poseName) }
                let flight = try stage.flight
                #expect(flight.settled == id, "\(poseName): it isn't open")
                #expect(flight.day(id) == day, "\(poseName): the day is gone")
                let scroll = try Self.pageScroll(stage.window, poseName)
                let height = poseName == "wide" ? nil : Double(try #require(SnapshotFrames.frames["opened-\(id)"]).height)
                let end = Double(max(0, scroll.contentSize.height - scroll.bounds.height))
                if let was {
                    let expected = min(end, was.offset(under: height))
                    #expect(abs(Double(scroll.contentOffset.y) - expected) < 2, "\(poseName): at \(scroll.contentOffset.y) of \(end), not \(expected)")
                } else {
                    try #require(end >= offset, "only \(end) to scroll")
                    scroll.setContentOffset(CGPoint(x: 0, y: offset), animated: false)
                    _ = await SnapshotWindow.settle()
                    was = PassScroll(offset: offset, passHeight: height)
                }
                Measures.record("fold \(poseName): the page at \(scroll.contentOffset.y) of \(end)")
            }
        }

        /// A covered pass is as tall before its face is made as after, in
        /// every state, so its ground's glows are the same from the first
        /// frame (1.0 (79), 18 Dec: the colours spread a moment after the
        /// page came in)
        @Test(arguments: ["closed", "tall", "wide"])
        func aCoveredPassIsItsHeightBeforeItsFaceIsMade(_ poseName: String) async throws {
            SnapshotFrames.frames = [:]
            let now = Date.now
            let cards = try ["linked", "signed-out", "first-sync", "syncing", "linked"].enumerated().map { index, file in
                try JSONDecoder().decode(ConnectionCard.self, from: JSONSerialization.data(withJSONObject: Self.card(file, as: index)))
            }
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try SnapshotWindow.show(
                PassStack(faces: cards.map { PassFace(card: $0, now: now) }) { face in
                    if let card = cards.first(where: { $0.id == face.id }) {
                        PassZone(card: card, kind: PassZoneKind(card: card, linking: false), now: now, pick: .constant(nil), onSyncNow: {}, onConnect: {})
                    }
                }
                .frame(width: min(pose.size.width, PassRoom.besideWidth))
                .environment(DemoServices.model(.signedIn)),
                in: pose
            )
            defer { window.isHidden = true }
            let heights = { cards.compactMap { SnapshotFrames.frames["pass-\($0.id)"]?.height } }
            await SnapshotWindow.frames(until: { heights().count == cards.count }, limit: 60)
            let first = heights()
            try #require(first.count == cards.count)
            // Past the page's arrival and a frame a face
            await SnapshotWindow.frames(120)
            let made = heights()
            #expect(zip(first, made).allSatisfy { abs($0 - $1) < 0.5 }, "\(first) became \(made)")
            #expect(Set(made.map { $0.rounded() }).count > 1, "every state as tall: \(made)")
        }

        /// How far back, picked and not yet sent, is still the pick
        @Test func aFoldKeepsHowFarBack() async throws {
            let card = try Self.card("first-sync", as: 1)
            let stage = try await Self.show([Self.card("linked", as: 0), card])
            defer { stage.window.isHidden = true }
            let scope = try #require(JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(card).utf8)).scope)
            let everything = SyncScope.line(.everything, scope: scope), id = stage.ids[1]
            do {
                let flight = try stage.flight
                flight.turn(to: id)
                await Self.rest(flight, on: id)
            }
            #expect(AccessibilityTree.first(in: stage.window) { $0 == everything } == nil, "picked already: this checks nothing")
            try await Self.press(scope.words.everything, in: stage.window)
            for poseName in ["tall", "wide", "closed"] {
                try await Self.fold(stage.window, to: poseName)
                #expect(AccessibilityTree.first(in: stage.window) { $0 == everything } != nil, "\(poseName): the pick is gone")
            }
        }

        /// Reduce Motion: a pass Settings opened on fades out as any other,
        /// nothing travelling (18 Dec: it was gone at once)
        @Test func aPassOpenFromTheStartFadesOutUnderReduceMotion() async throws {
            let cards = try (0..<3).map { try Self.card("linked", as: $0) }
            let stage = try await Self.show(cards)
            defer { stage.window.isHidden = true }
            let flight = try stage.flight
            flight.reduceMotion = true
            flight.show(stage.ids[2], cut: true)
            await SnapshotWindow.frames(10)
            let rest = stage.ids.map { SnapshotFrames.frames["pass-\($0)"]?.minY }
            #expect(flight.still && flight.fade == 1)
            flight.turn(to: nil)
            var frames = 0
            while flight.isOpenOrMoving, frames < 120 {
                await SnapshotWindow.frames(1)
                frames += 1
                #expect(stage.ids.map { SnapshotFrames.frames["pass-\($0)"]?.minY } == rest, "frame \(frames): the pile moved")
            }
            #expect(frames > 4, "gone in \(frames) frames")
        }

        /// Reduce Motion: a signed-out pass stays as it is under its page as
        /// that fades, its last line too (18 Dec: it slid 58 down)
        @Test func aSignedOutPassStaysStillUnderReduceMotion() async throws {
            let stage = try await Self.show([Self.card("linked", as: 0), Self.card("signed-out", as: 2)])
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, id = stage.ids[1]
            await SnapshotWindow.frames(until: { flight.heights[id].extra > 0 }, limit: 60)
            #expect(flight.heights[id].extra > 40, "nothing to slide: this checks nothing")
            flight.reduceMotion = true
            var fades: Set<Double> = []
            for next in [id, nil] {
                flight.turn(to: next)
                for _ in 0..<60 {
                    await SnapshotWindow.frames(1)
                    fades.insert(flight.progress(id))
                    #expect(flight.growth(id) == 0 && flight.grown(id) == 0 && flight.filled(id) == 0, "at \(flight.progress(id)) it came down \(flight.growth(id))")
                }
                #expect(flight.settled == next && !flight.isBusy)
            }
            #expect(fades == [0, 1], "it faded through \(fades)")
        }

        /// Settings' room changing under a moving pass: it goes on to where
        /// it lands now, no jump as it does
        @Test func aResizeOnTheWayLandsWithoutAJump() async throws {
            let cards = try (0..<3).map { try Self.card("linked", as: $0) }
            let stage = try await Self.show(cards)
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, id = stage.ids[2]
            var room = flight.room
            flight.turn(to: id)
            await SnapshotWindow.frames(until: { flight.progress(id) > 0.4 }, limit: 60)
            let old = flight.path.openTop
            room.bleed.top += 30
            flight.room = room
            #expect(flight.path.openTop == old + 30, "it still goes to \(old)")
            let held = flight.path
            await Self.rest(flight, on: id)
            #expect(flight.path == held, "the way changed as it landed")
        }

        // MARK: One pass and the next

        /// A pass opened before the last one landed starts at its own top,
        /// the bar with it
        @Test func theNextPassStartsWithItsOwnBar() async throws {
            let cards = try (0..<3).map { try Self.card("linked", as: $0) }
            let stage = try await Self.show(cards)
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, (a, b) = (stage.ids[0], stage.ids[1])
            flight.turn(to: a)
            await Self.rest(flight, on: a)
            flight.scrolled(a, to: 600, passHeight: 288)
            #expect(flight.isPassAway && flight.isScrolled)
            flight.turn(to: nil)
            await SnapshotWindow.frames(4)
            flight.turn(to: b)
            #expect(!flight.isPassAway && !flight.isScrolled, "\(b) opens under \(a)'s bar")
        }

        /// A slow disconnect of one pass, another opened meanwhile: that one
        /// stays open
        @Test func aDisconnectClosesItsOwnPassAlone() async throws {
            let cards = try (0..<3).map { try Self.card("linked", as: $0) }
            let (a, b) = (try #require(cards[0]["id"] as? String), try #require(cards[1]["id"] as? String))
            let gate = DemoGate(["\(Self.list)/\(a)"])
            await gate.open()
            let stage = try await Self.show(cards, gates: [gate])
            defer { stage.window.isHidden = true }
            let top = SnapshotFrames.frames["pass-\(a)"]?.minY
            stage.book["DELETE \(Self.list)/\(a)"] = #"{"removedAt":null,"toast":{"title":"Disconnected","undo":null}}"#
            let flight = try stage.flight
            flight.turn(to: a)
            await Self.rest(flight, on: a)
            _ = await SnapshotWindow.settle()
            let words = try #require(JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(cards[0]).utf8)).disconnect)
            try await Self.press(words.label, in: stage.window)
            await gate.close()
            try await Self.press(words.confirm, in: stage.window)
            _ = await SnapshotWindow.settle()
            flight.turn(to: nil)
            await SnapshotWindow.frames(4)
            flight.turn(to: b)
            await Self.rest(flight, on: b)
            stage.book[Self.list] = try Self.page(Array(cards.dropFirst()))
            await gate.open()
            await SnapshotWindow.frames(until: { flight.target != b }, limit: 120)
            #expect(flight.target == b, "\(b) closed with \(a)")
            flight.turn(to: nil)
            await Self.rest(flight, on: nil)
            let now = SnapshotFrames.frames["pass-\(b)"]?.minY
            #expect(now == top, "\(a) never left the stack: \(b) at \(String(describing: now)), not \(String(describing: top))")
        }

        /// A service no longer linked has a page but no pass: closed, it
        /// fades out over the list, and a pull puts it away too. With nothing
        /// linked there isn't even a stack to say so (18 Dec)
        @Test(arguments: [2, 0])
        func aPageWithoutAPassFadesBothWays(_ linked: Int) async throws {
            var row = try #require((PassFramesTests.json("connections/none.json")["cards"] as? [[String: Any]])?.last)
            row["notThisShow"] = 2
            let stage = try await Self.show((0..<linked).map { try Self.card("linked", as: $0) } + [row])
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, id = stage.ids[linked]
            for pulls in [false, true] {
                flight.turn(to: id)
                await SnapshotWindow.frames(until: { flight.fade == 1 && flight.settled == id }, limit: 60)
                await SnapshotWindow.frames(40)
                #expect(flight.still, "nothing in the stack to travel to")
                if pulls {
                    flight.pullBegan()
                    flight.pullEnded(by: 200, speed: 300)
                } else {
                    flight.turn(to: nil)
                }
                #expect(flight.still && !flight.isBusy)
                await SnapshotWindow.frames(until: { !flight.isOpenOrMoving }, limit: 120)
                #expect(!flight.isOpenOrMoving && !flight.still)
            }
        }

        // MARK: The stack

        /// The last pass gone, the one before it stands whole, what's below
        /// 16 under it
        @Test func theRowsFollowTheLastPassWhenItGoes() async throws {
            // Two heights: a first sync's chips, and a live one's week
            let cards = try [Self.card("linked", as: 0), Self.card("linked", as: 1), Self.card("first-sync", as: 2)]
            let stage = try await Self.show(cards, pose: "tall")
            defer { stage.window.isHidden = true }
            func gap(_ id: String) throws -> CGFloat {
                try #require(SnapshotFrames.frames["how-it-works-row"]).minY - #require(SnapshotFrames.frames["pass-\(id)"]).maxY
            }
            let tall = try #require(SnapshotFrames.frames["pass-\(stage.ids[2])"]).height
            let short = try #require(SnapshotFrames.frames["pass-\(stage.ids[1])"]).height
            #expect(abs(tall - short) > 10, "as tall as each other: this checks nothing")
            let before = try gap(stage.ids[2])
            #expect(abs(before - 16) < 1)
            stage.book["DELETE \(Self.list)/\(stage.ids[2])"] = #"{"removedAt":null,"toast":{"title":"Disconnected","undo":null}}"#
            let flight = try stage.flight
            flight.turn(to: stage.ids[2])
            await Self.rest(flight, on: stage.ids[2])
            _ = await SnapshotWindow.settle()
            stage.book[Self.list] = try Self.page(Array(cards.prefix(2)))
            let words = try #require(JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(cards[2]).utf8)).disconnect)
            try await Self.press(words.label, in: stage.window)
            try await Self.press(words.confirm, in: stage.window)
            await Self.rest(flight, on: nil)
            await SnapshotWindow.frames(40)
            let after = try gap(stage.ids[1])
            #expect(abs(after - 16) < 1, "\(after) under it")
        }

        // MARK: The zones

        /// Signed out: Connect again is in the head in the stack and under
        /// its words once open. Its foot comes down on the way without the
        /// pass being laid out: the page's copy then stands exactly where
        /// the stack's is drawn, and what's below holds
        @Test(arguments: ["closed", "tall", "wide"], [0, 2])
        func aSignedOutPassGrowsItsWayBackIn(_ poseName: String, _ at: Int) async throws {
            var cards = try (0..<3).map { try Self.card("linked", as: $0) }
            cards[at] = try Self.card("signed-out", as: at)
            let connect = try #require(cards[at]["connect"] as? String)
            let stage = try await Self.show(cards, pose: poseName)
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, id = stage.ids[at]
            func buttons() -> Int { AccessibilityTree.swipeOrder(in: stage.window).count { $0.hasPrefix(connect) } }
            let rest = try #require(SnapshotFrames.frames["pass-\(id)"])
            let below = SnapshotFrames.frames["how-it-works-row"]?.minY
            #expect(buttons() == 1)
            flight.turn(to: id)
            var heights: Set<CGFloat> = []
            for _ in 0..<180 where heights.isEmpty || flight.isBusy {
                await SnapshotWindow.frames(1)
                if let height = SnapshotFrames.frames["pass-\(id)"]?.height { heights.insert((height * 100).rounded() / 100) }
            }
            await SnapshotWindow.frames(6)
            #expect(heights == [(rest.height * 100).rounded() / 100], "laid out on the way: \(heights.sorted())")
            let opened = try #require(SnapshotFrames.frames["opened-\(id)"]), flown = try #require(SnapshotFrames.frames["pass-\(id)"])
            // The stack's as last recorded, a frame before it landed
            #expect(abs(opened.minY - flown.minY) < 1 && abs(opened.height - flight.height(of: id)) < 0.5, "\(poseName): the page's \(opened), the stack's \(flown) and \(flight.height(of: id))")
            #expect(opened.height > rest.height + 40, "\(opened.height) from \(rest.height)")
            if poseName == "wide" { #expect(abs(opened.midY - stage.window.bounds.midY) < 1) }
            #expect(buttons() == 1, "open: \(AccessibilityTree.swipeOrder(in: stage.window))")
            _ = await SnapshotWindow.settle()
            let page = SnapshotWindow.draw(stage.window)
            flight.freeze(id, at: 0.9999)
            await SnapshotWindow.frames(4)
            let last = SnapshotWindow.draw(stage.window)
            var apart: [Int] = []
            for x in stride(from: opened.minX + 6, to: opened.maxX - 6, by: 7) {
                for y in stride(from: opened.minY + 4, to: opened.maxY - 2, by: 5) where y < stage.window.bounds.height - 4 {
                    let point = CGPoint(x: x, y: y)
                    let (one, other) = try (ConnectedAppsSettingsTests.pixel(page, at: point), ConnectedAppsSettingsTests.pixel(last, at: point))
                    apart.append(zip(one, other).map { abs(Int($0) - Int($1)) }.max() ?? 0)
                }
            }
            Measures.record("signed out \(poseName) \(at): the last frame on the way \(apart.max() ?? -1) apart at most from the page's, \(apart.count { $0 > 8 }) of \(apart.count) points over 8")
            #expect(apart.count { $0 > 8 } * 50 < apart.count, "\(poseName): \(apart.count { $0 > 8 }) of \(apart.count) points change as it lands")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                for step in [0.12, 0.35, 0.6] {
                    flight.freeze(id, at: step)
                    await SnapshotWindow.frames(3)
                    SnapshotPNG.write(SnapshotWindow.draw(stage.window), to: URL(filePath: folder).appending(path: "signed-out-\(poseName)-\(at)-\(Int(step * 100)).png"))
                }
                SnapshotPNG.write(page, to: URL(filePath: folder).appending(path: "signed-out-\(poseName)-\(at).png"))
            }
            flight.show(nil, cut: true)
            flight.show(id, cut: true)
            await SnapshotWindow.frames(4)
            flight.turn(to: nil)
            await Self.rest(flight, on: nil)
            #expect(SnapshotFrames.frames["pass-\(id)"] == rest, "back at \(String(describing: SnapshotFrames.frames["pass-\(id)"]))")
            #expect(SnapshotFrames.frames["how-it-works-row"]?.minY == below)
        }

        /// Connected again from the stack, the pass has no room left over
        /// for the button: open wide it stands centred (18 Dec: 29 too high)
        @Test func aPassConnectedAgainForgetsItsButton() async throws {
            let cards = try [Self.card("signed-out", as: 0), Self.card("linked", as: 1), Self.running(Self.card("syncing", as: 2))]
            let stage = try await Self.show(cards, pose: "wide")
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, id = stage.ids[0]
            await SnapshotWindow.frames(until: { flight.heights[id].extra > 0 }, limit: 60)
            #expect(flight.heights[id].extra > 40)
            stage.book[Self.list] = try Self.page([Self.card("linked", as: 0), cards[1], cards[2]])
            await SnapshotWindow.frames(until: { flight.heights[id].extra == 0 }, limit: 420)
            _ = await SnapshotWindow.settle()
            #expect(flight.heights[id].extra == 0)
            flight.turn(to: id)
            await Self.rest(flight, on: id)
            let opened = try #require(SnapshotFrames.frames["opened-\(id)"]), flown = try #require(SnapshotFrames.frames["pass-\(id)"])
            #expect(abs(opened.midY - stage.window.bounds.midY) < 1 && abs(opened.minY - flown.minY) < 0.5, "the page's \(opened), the stack's \(flown)")
        }

        /// The last pass changes while it's open (Sync now on a first sync):
        /// the rows are at its new foot before it lands, and stay
        @Test func theRowsKnowAPassThatChangedWhileOpen() async throws {
            let cards = try [Self.card("linked", as: 0), Self.card("first-sync", as: 1)]
            let stage = try await Self.show(cards, pose: "tall")
            defer { stage.window.isHidden = true }
            let flight = try stage.flight, id = stage.ids[1]
            let before = try #require(SnapshotFrames.frames["pass-\(id)"]).height
            flight.turn(to: id)
            await Self.rest(flight, on: id)
            stage.book["POST \(Self.list)/\(id)/sync"] = try PassFramesTests.contract("connections-sync/queued.json")
            stage.book[Self.list] = try Self.page([cards[0], Self.running(Self.card("syncing", as: 1))])
            try await Self.press("Sync now", in: stage.window)
            await SnapshotWindow.frames(until: { abs((SnapshotFrames.frames["opened-\(id)"]?.height ?? before) - before) > 10 }, limit: 200)
            _ = await SnapshotWindow.settle()
            flight.turn(to: nil)
            await SnapshotWindow.frames(until: { !flight.isOpenOrMoving }, limit: 180)
            var places: Set<CGFloat> = []
            for _ in 0..<40 {
                if let y = SnapshotFrames.frames["how-it-works-row"]?.minY { places.insert(y.rounded()) }
                await SnapshotWindow.frames(1)
            }
            let pass = try #require(SnapshotFrames.frames["pass-\(id)"])
            #expect(abs(pass.height - before) > 10, "as tall as before: this checks nothing")
            #expect(places == [(pass.maxY + 16).rounded()], "the rows at \(places.sorted()), the pass's foot at \(pass.maxY)")
        }

        /// Sync now rings as a pass comes to it, not as the page loads nor
        /// as the pass opens
        @Test func syncNowRingsOnlyAsItsFaceArrives() async throws {
            let ready = try [Self.card("linked", as: 0), Self.card("first-sync", as: 1)]
            let stage = try await Self.show(ready)
            LayoutProbe.counts[.flashRing] = 0
            let flight = try stage.flight
            await SnapshotWindow.frames(40)
            flight.turn(to: stage.ids[1])
            await Self.rest(flight, on: stage.ids[1])
            await SnapshotWindow.frames(40)
            flight.turn(to: nil)
            await Self.rest(flight, on: nil)
            stage.window.isHidden = true
            #expect(LayoutProbe.counts[.flashRing] == 0, "it rang with nothing new")

            let later = try await Self.show([ready[0], Self.running(Self.card("syncing", as: 1))])
            defer { later.window.isHidden = true }
            later.book[Self.list] = try Self.page(ready)
            await SnapshotWindow.frames(until: { (LayoutProbe.counts[.flashRing] ?? 0) > 0 }, limit: 500)
            #expect(LayoutProbe.counts[.flashRing] == 1)
        }

        /// Plex's Create a new URL the same: as the old one stops working,
        /// not where the page loads on it or its pass opens
        @Test func createANewURLRingsOnlyAsItBreaks() async throws {
            let live = try Self.card("linked", as: 0)
            let stage = try await Self.show([live], plex: "plex-broken")
            LayoutProbe.counts[.flashRing] = 0
            let flight = try stage.flight
            await SnapshotWindow.frames(40)
            flight.turn(to: PassFace.plex)
            await Self.rest(flight, on: PassFace.plex)
            await SnapshotWindow.frames(40)
            flight.turn(to: nil)
            await Self.rest(flight, on: nil)
            stage.window.isHidden = true
            #expect(LayoutProbe.counts[.flashRing] == 0, "it rang with nothing new")

            let later = try await Self.show([Self.running(Self.card("syncing", as: 0))], plex: "plex-receiving")
            defer { later.window.isHidden = true }
            later.book[Self.list] = try Self.page([live], plex: "plex-broken")
            await SnapshotWindow.frames(until: { (LayoutProbe.counts[.flashRing] ?? 0) > 0 }, limit: 500)
            #expect(LayoutProbe.counts[.flashRing] == 1)
        }

        /// `card` with its run just asked for: the list reads it every 5 s
        private static func running(_ card: [String: Any]) -> [String: Any] {
            var card = card
            var sync = card["sync"] as? [String: Any] ?? [:]
            sync["running"] = (Date.now.timeIntervalSince1970 * 1000).rounded()
            card["sync"] = sync
            return card
        }

        // MARK: Left on its way

        /// Another tab over a pass on its way: it's there when Settings
        /// comes back, and Settings' place knows
        @Test func aPassLeftOnItsWayIsWhereItWent() {
            let flight = PassFlightDriver()
            flight.knows(["netflix", "prime"])
            flight.show("netflix")
            flight.leaves()
            #expect(flight.settled == "netflix" && !flight.isBusy)

            var told: [String?] = []
            flight.onTurn = { told.append($0) }
            flight.turn(to: nil)
            flight.leaves()
            #expect(flight.pages.isEmpty && flight.target == nil && !flight.isBusy)
            #expect(told == [nil])
        }

        // MARK: The poll

        /// One poll while a sync runs, under an opened pass too
        @Test func aRunIsReadOnceATurn() async throws {
            let card = try Self.running(Self.card("syncing", as: 0))
            let stage = try await Self.show([card, try Self.card("linked", as: 1)])
            defer { stage.window.isHidden = true }
            let flight = try stage.flight
            flight.turn(to: stage.ids[0])
            await Self.rest(flight, on: stage.ids[0])
            func reads() -> Int { stage.log.all.count { $0.hasSuffix(Self.list) } }
            let before = reads()
            // The poll's turn is 5 s in a run's first minute
            await SnapshotWindow.frames(until: { reads() > before }, limit: 500)
            // The next turn whole: nothing in it, then one
            try await Task.sleep(for: .seconds(4))
            #expect(reads() == before + 1, "\(reads() - before) reads in one turn")
            await SnapshotWindow.frames(until: { reads() > before + 1 }, limit: 180)
            await SnapshotWindow.frames(60)
            #expect(reads() == before + 2, "\(reads() - before) reads in two turns")
        }
    }
}
