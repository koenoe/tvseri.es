import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

private typealias PassFramesTests = WindowSuites.PassFramesTests

/// Connected apps before, without and after its answers: ghosts where the
/// real thing lands, a pass that never waits for the network, what's known
/// kept on screen, and each failure said at its place.
extension WindowSuites.ConnectedAppsSettingsTests {
    private static let list = "/api/app/me/connections"

    /// Three live passes whose week is the detail's own marks, and that detail
    @MainActor private struct Live {
        var page: [String: Any]
        let detail: String

        init(review: Int = 0) throws {
            page = try JSONSerialization.jsonObject(with: Data(WindowSuites.PassOpenTests.ten(3).utf8)) as? [String: Any] ?? [:]
            var live = try PassFramesTests.json("connection-detail/live.json")
            var activity = live["activity"] as? [String: Any] ?? [:]
            let mark = (activity["marks"] as? [[String: Any]] ?? []).first ?? [:]
            // Two a day, the newest an hour ago
            let now = (Date.now.timeIntervalSince1970 - 3600) * 1000
            let times = (0..<6).map { (now - Double($0 / 2) * 86_400_000 - Double($0 % 2) * 600_000).rounded() }
            activity["marks"] = times.enumerated().map { index, at in
                mark.merging(["at": ["at": at, "prefix": "", "style": "day-first"], "key": "\(index)"]) { $1 }
            }
            live["activity"] = activity
            if review > 0 { live["review"] = try PassFramesTests.json("connection-detail/review.json")["review"] }
            page["cards"] = (page["cards"] as? [[String: Any]] ?? []).map { card in
                var card = card
                var last = card["lastWatched"] as? [String: Any] ?? [:]
                last["at"] = ["at": times[0], "prefix": "", "style": "day-first"]
                card["lastWatched"] = last
                var week = card["week"] as? [String: Any] ?? [:]
                week["marks"] = times
                card["week"] = week
                card["review"] = review
                if review > 0 { card["reviewCue"] = ["button": "Review", "line": "\(review) to review"] }
                return card
            }
            detail = try PassFramesTests.text(live)
        }

        var body: String { get throws { try PassFramesTests.text(page) } }
        var ids: [String] { (page["cards"] as? [[String: Any]] ?? []).compactMap { $0["id"] as? String } }
    }

    private func open(_ model: AppModel, _ poseName: String) async throws -> UIWindow {
        let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
        await model.refresh()
        var navigation = SettingsNavigation()
        navigation.open(.connectedApps)
        SnapshotFrames.frames = [:]
        let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: pose)
        AccessibilityTree.enable()
        return window
    }

    private func words(_ window: UIWindow, _ matches: @escaping (String) -> Bool) async -> NSObject? {
        var found: NSObject?
        await SnapshotWindow.frames(until: {
            found = AccessibilityTree.first(in: window, where: matches)
            return found != nil
        }, limit: 300)
        return found
    }

    private func shot(_ window: UIWindow, _ name: String) {
        guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
        SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "state-\(name).png"))
    }

    private static func near(_ one: CGRect?, _ other: CGRect?) -> Bool {
        guard let one, let other else { return false }
        return abs(one.minX - other.minX) <= 2 && abs(one.minY - other.minY) <= 2 && abs(one.width - other.width) <= 2 && abs(one.height - other.height) <= 2
    }

    /// Cold, the new stack stands already: heads 72 apart, the last pass
    /// whole, its line and How it works in words, one "Loading…" aloud; the
    /// answer lands where its ghosts stood
    @Test(arguments: ["closed", "tall", "wide"])
    func theStackStandsBeforeItsAnswer(_ poseName: String) async throws {
        let live = try Live()
        let gate = DemoGate([Self.list])
        let window = try await open(DemoServices.model(.signedIn, hanging: ["/api/app/me/watch-providers/sync"], gates: [gate], answers: [Self.list: try live.body]), poseName)
        defer { window.isHidden = true }
        _ = try #require(await words(window) { $0 == String(localized: .loading) }, "nothing says it loads")
        _ = await SnapshotWindow.settle()
        let ghosts = SnapshotFrames.frames
        let said = Set(AccessibilityTree.elements(in: window) { $0 == String(localized: .loading) }.map(ObjectIdentifier.init))
        #expect(said.count == 1, "\(poseName): \(said.count) say they load")
        #expect(AccessibilityTree.first(in: window) { $0.contains("Service name") } == nil, "\(poseName): a ghost is read out")
        let lede = ConnectedApps.placeholder(passes: 3).lede
        #expect(AccessibilityTree.first(in: window) { $0 == lede } != nil, "\(poseName): the lede waits")
        #expect(abs((ghosts["pass-ghost-1"]?.minY ?? 0) - (ghosts["pass-ghost-0"]?.minY ?? 0) - PassHead.height) < 0.01)
        shot(window, "cold-\(poseName)")
        await gate.open()
        _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-\(live.ids[2])"] != nil }, limit: 300)
        _ = await SnapshotWindow.settle()
        for (index, id) in live.ids.enumerated() {
            var (ghost, real) = (ghosts["pass-ghost-\(index)"], SnapshotFrames.frames["pass-\(id)"])
            // Under the next one, its head is all there is to see
            if index < live.ids.count - 1 {
                ghost?.size.height = PassHead.height
                real?.size.height = PassHead.height
            }
            #expect(Self.near(ghost, real), "\(poseName) \(id): \(String(describing: ghost)) became \(String(describing: real))")
        }
        // The answer has no service left to connect
        #expect(AccessibilityTree.first(in: window) { $0 == "More you can connect" } == nil, "\(poseName): a heading over nothing")
        shot(window, "landed-\(poseName)")
    }

    /// From the first frame to the answer, as the faces are made one by one:
    /// every ghost's head shows at its place, the last one whole, and what
    /// stands under the pile never moves
    @Test(arguments: [1, 3, 4, 7])
    func nothingMovesAsThePassesComeIn(_ count: Int) async throws {
        var page = try #require(JSONSerialization.jsonObject(with: Data(WindowSuites.PassOpenTests.ten(count).utf8)) as? [String: Any])
        let ids = (page["cards"] as? [[String: Any]] ?? []).compactMap { $0["id"] as? String }
        // One to connect, so the group under the pile is there both ways
        let row = try #require((PassFramesTests.json("connections/none.json")["cards"] as? [[String: Any]])?.last)
        page["cards"] = (page["cards"] as? [[String: Any]] ?? []) + [row.merging(["id": "other"]) { $1 }]
        let rows = (0..<count).map { #"{"card":"\#($0)","connect":null,"id":\#($0),"line":null,"manage":"Manage","removable":true}"# }
        let sync = #"{"note":{"lead":"","link":""},"rows":[\#(rows.joined(separator: ","))]}"#
        let gate = DemoGate([Self.list])
        let model = DemoServices.model(.signedIn, gates: [gate], answers: [Self.list: try PassFramesTests.text(page), "/api/app/me/watch-providers/sync": sync])
        // Kept from the opening before: as many ghosts as passes
        _ = try await model.load(.servicesSync())
        let window = try await open(model, "tall")
        defer { window.isHidden = true }
        var places: [Set<CGFloat>] = [[], [], []]
        func look(_ name: (Int) -> String) {
            let frames = SnapshotFrames.frames
            guard let first = frames[name(0)], let last = frames[name(count - 1)] else { return }
            for index in 0..<count {
                let ghost = frames[name(index)] ?? .zero
                #expect(abs(ghost.minY - first.minY - CGFloat(index) * PassHead.height) < 0.5 && ghost.height >= PassHead.height, "\(name(index)): \(ghost) under \(first)")
            }
            for (index, y) in [first.minY, last.height, frames["how-it-works-row"]?.minY].enumerated() { if let y { places[index].insert(y.rounded()) } }
        }
        for _ in 0..<40 {
            await SnapshotWindow.frames(1)
            look { "pass-ghost-\($0)" }
        }
        #expect(places.allSatisfy { $0.count == 1 }, "\(count) ghosts: \(places)")
        shot(window, "ghosts-\(count)")
        // Only the answer's own from here
        for index in 0..<count { SnapshotFrames.frames["pass-ghost-\(index)"] = nil }
        await gate.open()
        for _ in 0..<60 {
            await SnapshotWindow.frames(1)
            look { "pass-\(ids[$0])" }
        }
        #expect(SnapshotFrames.frames["pass-\(ids[0])"] != nil && places.allSatisfy { $0.count == 1 }, "\(count) passes: \(places)")
    }

    /// Disconnected from its page, a pass far down the pile leaves the list
    /// where it was scrolled to
    @Test(arguments: ["closed", "tall", "wide"])
    func theListStaysWhereItWasAfterDisconnect(_ poseName: String) async throws {
        var page = try #require(JSONSerialization.jsonObject(with: Data(WindowSuites.PassOpenTests.ten().utf8)) as? [String: Any])
        let cards = page["cards"] as? [[String: Any]] ?? []
        let ids = cards.compactMap { $0["id"] as? String }
        let id = ids[5]
        let book = DemoBook()
        book[Self.list] = try PassFramesTests.text(page)
        book["DELETE \(Self.list)/\(id)"] = #"{"removedAt":null,"toast":{"title":"Disconnected","undo":null}}"#
        let window = try await open(DemoServices.model(.signedIn, answers: ["\(Self.list)/\(id)": PassFramesTests.contract("connection-detail/live.json")], book: book), poseName)
        defer { window.isHidden = true }
        // The covered passes are heads alone until the screen is at rest
        let made = await SnapshotWindow.frames(until: { ids.allSatisfy { (SnapshotFrames.frames["pass-\($0)"]?.height ?? 0) > 100 } }, limit: 400)
        #expect(made, "\(poseName): a pass without its face")
        _ = await SnapshotWindow.settle()
        let list = try #require(SnapshotWindow.primaryScroll(in: window))
        // Room to scroll left with one fewer
        let y = min(160, list.contentSize.height - list.bounds.height - PassHead.height)
        list.setContentOffset(CGPoint(x: 0, y: y), animated: false)
        _ = await SnapshotWindow.settle()
        let first = try #require(SnapshotFrames.frames["pass-\(ids[2])"])
        let flight = try #require(PassFlightDriver.latest)
        flight.turn(to: id)
        _ = await SnapshotWindow.frames(until: { flight.settled == id && !flight.isBusy }, limit: 180)
        _ = await SnapshotWindow.settle()
        page["cards"] = cards.filter { $0["id"] as? String != id }
        page["wallet"] = ["front": NSNull(), "order": ids.filter { $0 != id }] as [String: Any]
        book[Self.list] = try PassFramesTests.text(page)
        let words = try #require(JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(cards[5]).utf8)).disconnect)
        _ = try #require(await self.words(window) { $0 == words.label }, "no Disconnect").accessibilityActivate()
        _ = try #require(await self.words(window) { $0 == words.confirm }, "it doesn't ask").accessibilityActivate()
        _ = await SnapshotWindow.frames(until: { flight.settled == nil && !flight.isBusy && !flight.isOpenOrMoving }, limit: 300)
        _ = await SnapshotWindow.settle()
        await SnapshotWindow.frames(40)
        #expect(flight.settled == nil)
        #expect(AccessibilityTree.first(in: window) { $0 == words.label } == nil, "its page is still there")
        #expect(abs(list.contentOffset.y - y) < 0.5, "\(poseName): \(y) became \(list.contentOffset.y)")
        let after = try #require(SnapshotFrames.frames["pass-\(ids[2])"])
        #expect(Self.near(first, after), "\(poseName): \(first) became \(after)")
        let next = try #require(SnapshotFrames.frames["pass-\(ids[6])"])
        #expect(abs(next.minY - after.minY - 3 * PassHead.height) < 0.5, "\(poseName): the pile didn't close up")
        shot(window, "disconnected-\(poseName)")
    }

    /// The face is as tall with a picture and a logo as without either, and
    /// as its ghost; its words never reach the week, nor leave the tile
    @Test(arguments: [(336.0, DynamicTypeSize.large), (336, .xLarge), (336, .accessibility3), (411, .large), (559, .large), (664, .accessibility5)])
    func theFaceHoldsItsPlace(_ width: Double, _ typeSize: DynamicTypeSize) async throws {
        var faces: [String: CGRect] = [:]
        var foot: CGFloat = 0
        for kind in ["whole", "no picture", "no logo", "long", "ghost", "square logo", "no week", "white", "white long"] {
            var card = try PassFramesTests.card("connections/linked.json", "netflix")
            var last = try #require(card["lastWatched"] as? [String: Any])
            #expect(last["backdrop"] is String && last["logo"] is String, "the contract has no picture")
            if kind == "no picture" || kind == "ghost" { last["backdrop"] = NSNull() }
            if kind.hasPrefix("white") { last["backdrop"] = TestPictures.white.absoluteString }
            if kind == "square logo" { last["logo"] = TestPictures.square.absoluteString }
            if ["no logo", "long", "ghost", "white long"].contains(kind) { last["logo"] = NSNull() }
            if kind.hasSuffix("long") {
                last["title"] = "The Lord of the Rings: The Rings of Power"
                last["episodeTitle"] = "Where the Stars Are Strange and the Rivers Run North"
            }
            card["lastWatched"] = last
            let made = try JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(card).utf8))
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(
                PassLiveZone(lastWatched: made.lastWatched, week: kind == "no week" ? nil : made.week, now: .now)
                    .placeholderPage(kind == "ghost")
                    // A zone's room on a pass this wide
                    .padding(Spacing.s16)
                    .frame(width: width)
                    .dynamicTypeSize(typeSize),
                in: #require(SnapshotWindow.all.first { $0.name == "wide" })
            )
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            // A picture fades in over 0.6 s
            await SnapshotWindow.frames(45)
            shot(window, "face-\(Int(width))-\(typeSize)-\(kind)")
            let frames = SnapshotFrames.frames
            let face = try #require(frames["pass-face"])
            let words = try #require(frames["pass-face-when"])
            let episode = try #require(frames["pass-face-episode"])
            let week = kind == "no week" ? CGRect(x: words.maxX + 1, y: words.minY, width: 1, height: 1) : try #require(frames["pass-face-week"])
            if typeSize == .large {
                if kind == "whole" { foot = words.maxY }
                #expect(abs(words.maxY - foot) <= 0.5, "\(kind): the time left the foot")
            }
            let title = try #require(frames["pass-face-title"])
            #expect(!words.intersects(week), "\(kind): the time runs into the week")
            #expect(!episode.intersects(title) && episode.maxY <= words.minY, "\(kind): \(title), \(episode), \(words)")
            #expect(abs(face.width - (width - 16)) <= 0.5, "\(kind): \(face.width) wide")
            for part in [words, week, title, episode] {
                #expect(face.insetBy(dx: -0.5, dy: -0.5).contains(part), "\(kind): \(part) leaves \(face)")
            }
            faces[kind] = face
            // Normal type has the approved shade (owner, 18 Dec: nothing
            // darker for contrast's sake); larger type, which fills the
            // tile, keeps 4.5:1 on white: the ground beside each word, its
            // own ink over it. A logo is the series' own
            guard kind.hasPrefix("white"), typeSize > .large else { continue }
            let image = SnapshotWindow.draw(window)
            var read = [(name: "episode", part: episode, ink: 1.0, chip: 0.1), ("time", words, 0.8, 0), ("days", week.divided(atDistance: 14, from: .maxYEdge).slice, 0.6, 0)]
            if kind == "white long" { read.append(("title", title, 1, 0)) }
            for (name, part, ink, chip) in read {
                // At the top of the letters, left of them and right (the
                // days: between two)
                let top = part.minY + (name == "episode" ? 6 : 4)
                for x in [face.minX + 4, name == "days" ? week.minX + (typeSize.isAccessibilitySize ? 43 : 24) : part.maxX + 3] {
                    let ground = try Self.pixel(image, at: CGPoint(x: x, y: top))
                    let ratio = Self.contrast(ink: ink, chip: chip, on: ground)
                    Measures.record("face \(Int(width)) \(typeSize) \(kind) \(name): \(ratio.formatted(.number.precision(.fractionLength(1)))):1 at \(Int(x - face.minX))")
                    #expect(ratio >= 4.5, "\(Int(width)) \(typeSize) \(kind): \(name) has \(ratio):1")
                }
            }
        }
        // Larger type makes it as tall as its words
        guard typeSize == .large else { return }
        let tall = min(220, ((width - 16) * 9 / 16).rounded())
        for (kind, face) in faces {
            #expect(abs(face.height - tall) <= 0.5, "\(kind): \(face.height) high, not \(tall)")
        }
    }

    /// White at `ink` on `ground`, a chip's white under it
    private static func contrast(ink: Double, chip: Double, on ground: [UInt8]) -> Double {
        func light(_ over: (Double) -> Double) -> Double {
            let linear = ground.prefix(3).map { value in
                let part = over(Double(value) / 255)
                return part <= 0.04045 ? part / 12.92 : pow((part + 0.055) / 1.055, 2.4)
            }
            return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
        }
        let under = { (part: Double) in part * (1 - chip) + chip }
        return (light { under($0) * (1 - ink) + ink } + 0.05) / (light(under) + 0.05)
    }

    /// Nothing connected, as the services' rows know: no stack promised
    @Test func withNothingConnectedNoStackIsPromised() throws {
        func sync(_ manage: String) throws -> ServicesSync {
            try JSONDecoder().decode(ServicesSync.self, from: Data(#"{"note":{"lead":"","link":""},"rows":[{"card":"netflix","connect":null,"id":8,"line":null,"manage":\#(manage),"removable":true}]}"#.utf8))
        }
        #expect(try ConnectedApps.likelyPasses(sync("null")) == 0)
        #expect(try ConnectedApps.likelyPasses(sync(#""Manage Netflix""#)) == 1)
        #expect(ConnectedApps.likelyPasses(nil) == 3)
        #expect(ConnectedApps.placeholder(passes: 0).cards.allSatisfy { $0.state == .none })
        #expect(ConnectedApps.placeholder(passes: 9).cards.filter { $0.state == .on }.count == 9)
    }

    /// What the app says before an answer is what the answer will say
    @Test func theWordsBeforeAnAnswerAreItsOwn() throws {
        let ghost = ConnectedApps.placeholder(passes: 1)
        let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(PassFramesTests.contract("connections/linked.json").utf8))
        #expect(ghost.lede == page.lede)
        #expect(ghost.howItWorks.open == page.howItWorks.open)
        #expect(ghost.cards.first?.lastWatched?.heading == page.cards.compactMap { $0.lastWatched }.first?.heading)
        let review = try JSONDecoder().decode(ConnectionDetail.self, from: Data(PassFramesTests.contract("connection-detail/review.json").utf8)).review
        var card = try PassFramesTests.card("connections/linked.json", "netflix")
        card["review"] = 30
        let counted = try JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(card).utf8))
        #expect(ConnectionDetail.placeholder(of: counted).review?.title == review?.title)
        #expect(ConnectionDetail.placeholder(of: counted).review?.shownCount == 30)
        let running = try JSONDecoder().decode(ConnectedApps.self, from: Data(PassFramesTests.contract("connections/syncing.json").utf8)).cards.first { $0.sync?.running != nil }
        #expect(running.map { PassFace(card: $0, now: .now, starting: true).status.line } == running?.status.text)
        // A live link's has no contract answer of its own (`runningWords`)
        #expect(try PassFace(card: #require(page.cards.first { $0.state == .on }), now: .now, starting: true).status.line == "Syncing now")
    }

    /// Pressed, a pass opens whole with its detail still out: its blocks
    /// ghosts at their place, To review with its count; the detail lands on
    /// them
    @Test(arguments: ["closed", "tall", "wide"])
    func aPassOpensBeforeItsDetail(_ poseName: String) async throws {
        let live = try Live(review: 60)
        let id = live.ids[1]
        let gate = DemoGate(["\(Self.list)/\(id)"])
        let window = try await open(DemoServices.model(.signedIn, gates: [gate], answers: [Self.list: try live.body, "\(Self.list)/\(id)": live.detail]), poseName)
        defer { window.isHidden = true }
        _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-\(id)"] != nil }, limit: 300)
        _ = await SnapshotWindow.settle()
        let flight = try #require(PassFlightDriver.latest)
        flight.turn(to: id)
        let opened = await SnapshotWindow.frames(until: { flight.settled == id }, limit: 180)
        #expect(opened, "\(poseName): it waited for its detail")
        _ = await SnapshotWindow.settle()
        let ghosts = SnapshotFrames.frames
        #expect(AccessibilityTree.first(in: window) { $0.contains("To review") && $0.contains("60") } != nil, "\(poseName): To review has no count")
        shot(window, "opened-cold-\(poseName)")
        await gate.open()
        _ = await words(window) { $0.contains("Episode 3") }
        _ = await SnapshotWindow.settle()
        #expect(ghosts["block-1"] != nil, "\(poseName): no list to come")
        for block in 0...3 where ghosts["block-\(block)"] != nil || SnapshotFrames.frames["block-\(block)"] != nil {
            #expect(Self.near(ghosts["block-\(block)"], SnapshotFrames.frames["block-\(block)"]), "\(poseName) block \(block): \(String(describing: ghosts["block-\(block)"])) became \(String(describing: SnapshotFrames.frames["block-\(block)"]))")
        }
        shot(window, "opened-landed-\(poseName)")
    }

    /// A detail that doesn't load says so in the list's place with Try
    /// again; the pass and its account stand
    @Test(arguments: ["closed", "tall", "wide"])
    func aDetailThatFailsSaysSoAtItsPlace(_ poseName: String) async throws {
        let live = try Live()
        let id = live.ids[1]
        let window = try await open(DemoServices.model(.signedIn, answers: [Self.list: try live.body], failures: ["GET \(Self.list)/\(id)": 500]), poseName)
        defer { window.isHidden = true }
        _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-\(id)"] != nil }, limit: 300)
        _ = await SnapshotWindow.settle()
        try #require(PassFlightDriver.latest).turn(to: id)
        #expect(await words(window) { $0.contains("Earlier episodes didn\u{2019}t load.") } != nil, "\(poseName): nothing says so")
        #expect(AccessibilityTree.first(in: window) { $0 == "Try again" } != nil)
        #expect(AccessibilityTree.first(in: window) { $0.hasPrefix("Disconnect") } != nil, "\(poseName): its account went too")
        _ = await SnapshotWindow.settle()
        shot(window, "opened-failed-\(poseName)")
    }

    /// The list that doesn't load: its words and Try again, never a ghost
    @Test func aListThatFailsSaysSo() async throws {
        let window = try await open(DemoServices.model(.signedIn, failures: ["GET \(Self.list)": 500]), "closed")
        defer { window.isHidden = true }
        #expect(await words(window) { $0.contains("didn\u{2019}t load.") } != nil)
        #expect(AccessibilityTree.first(in: window) { $0 == String(localized: .loading) } == nil)
        _ = await SnapshotWindow.settle()
        shot(window, "failed-closed")
    }

    /// Read again without an answer, the old ones stay, unfailed
    @Test func oldAnswersStayWhenANewReadFails() async throws {
        let live = try Live(review: 60)
        let id = live.ids[0]
        let data = SettingsData()
        let good = DemoServices.model(.signedIn, answers: [Self.list: try live.body, "\(Self.list)/\(id)": live.detail])
        await good.refresh()
        await data.loadConnectedApps(good)
        await data.loadConnectionDetail(good, service: id)
        let before = (data.connectedApps, data.connectionDetails[id])
        #expect(before.0 != nil && before.1 != nil)
        let bad = DemoServices.model(.signedIn, failures: ["GET \(Self.list)": 500, "GET \(Self.list)/\(id)": 500, "GET \(Self.list)/\(live.ids[1])": 500])
        await bad.refresh()
        await data.loadConnectedApps(bad, joining: false)
        await data.loadConnectionDetail(bad, service: id, joining: false)
        #expect(data.connectedApps == before.0 && !data.connectedAppsFailed)
        #expect(data.connectionDetails[id] == before.1 && data.failedDetails.isEmpty)
        await data.loadConnectionDetail(bad, service: live.ids[1], joining: false)
        #expect(data.failedDetails == [live.ids[1]])
    }

    /// A read that left before a write answers after it: what the member
    /// settled stays settled, under the write and once it's done
    @Test(arguments: [false, true])
    func aReadAWriteOvertookNeverUndoesIt(_ done: Bool) async throws {
        let live = try Live(review: 60)
        let id = live.ids[0]
        let data = SettingsData()
        let model = DemoServices.model(.signedIn, answers: [Self.list: try live.body, "\(Self.list)/\(id)": live.detail])
        await model.refresh()
        await data.loadConnectionDetail(model, service: id)
        let review = try #require(data.connectionDetails[id]?.review)
        let item = try #require(review.groups.lazy.compactMap(\.items.first).first)

        await data.loadConnectionDetail(model, service: id, joining: false) {
            // The read is in, not yet drawn: Skip goes first
            data.updateReview(id) { $0.closing(item) }
            data.startsWrite(id)
            if done { data.endsWrite(id) }
        }

        #expect(data.connectionDetails[id]?.review == review.closing(item))
        // The next read is the server's again
        if done {
            await data.loadConnectionDetail(model, service: id, joining: false)
            #expect(data.connectionDetails[id]?.review == review)
        }
    }

    /// After a relaunch the first frame has the last answers: no grey
    /// passes to guess, nothing moves (owner, 19 Dec)
    @Test func aRelaunchOpensOnTheLastAnswers() async throws {
        let live = try Live(review: 1)
        let id = live.ids[0]
        let kept = URL.temporaryDirectory.appending(path: "relaunch-\(UUID().uuidString)")
        let before = DemoServices.model(.signedIn, answers: [Self.list: try live.body, "\(Self.list)/\(id)": live.detail], kept: kept)
        await before.refresh()
        let read = SettingsData()
        await read.loadConnectedApps(before)
        await read.loadConnectionDetail(before, service: id)
        try #require(read.connectedApps != nil && read.connectionDetails[id] != nil)

        // Nothing answers: what shows is what was kept
        let model = DemoServices.model(.loading, kept: kept)
        await SettingsData.keepAtHand(model, logos: nil)
        let data = SettingsData()
        data.paint(model)
        data.paintDetail(model, service: id)
        #expect(data.connectedApps == read.connectedApps)
        #expect(data.connectionDetails[id] == read.connectionDetails[id])
    }

    /// Settled to the last, To review ends in words and the pass asks
    /// nothing more; refused, the entry and the count come back
    @Test(arguments: [false, true])
    func theLastEntryLeavesACalmEnd(_ refused: Bool) async throws {
        var live = try Live(review: 1)
        let id = live.ids[0]
        live.page["wallet"] = ["front": NSNull(), "order": live.ids]
        var detail = try #require(try JSONSerialization.jsonObject(with: Data(live.detail.utf8)) as? [String: Any])
        var review = try #require(detail["review"] as? [String: Any])
        var groups = review["groups"] as? [[String: Any]] ?? []
        let item = try #require((groups.last?["items"] as? [[String: Any]])?.first)
        for index in groups.indices { groups[index]["items"] = index == groups.count - 1 ? [item] : [] }
        let keys = (item["entries"] as? [[String: Any]] ?? []).compactMap { $0["key"] as? String }
        review.merge(["groups": groups, "order": keys, "count": keys.count, "nextCursor": NSNull(), "overflow": NSNull()]) { $1 }
        detail["review"] = review
        let book = DemoBook()
        book["POST \(Self.list)/\(id)/review/dismiss"] = try PassFramesTests.text(["closed": keys, "failed": NSNull(), "toast": NSNull()])
        let window = try await open(DemoServices.model(.signedIn, answers: [Self.list: try live.body, "\(Self.list)/\(id)": PassFramesTests.text(detail)], book: book, failures: refused ? ["POST \(Self.list)/\(id)/review/dismiss": 500] : [:]), "closed")
        defer { window.isHidden = true }
        _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-\(id)"] != nil }, limit: 300)
        _ = await SnapshotWindow.settle()
        let flight = try #require(PassFlightDriver.latest)
        flight.openReview(id)
        flight.turn(to: id)
        let skip = try #require(await words(window) { $0.hasPrefix("Skip: ") }, "To review isn't open")
        _ = await SnapshotWindow.settle()
        _ = skip.accessibilityActivate()
        if refused {
            _ = await SnapshotWindow.settle()
            #expect(await words(window) { $0.hasPrefix("Skip: ") } != nil, "a refused Skip lost its row")
            #expect(AccessibilityTree.first(in: window) { $0 == String(localized: .reviewDone) } == nil)
        } else {
            #expect(await words(window) { $0 == String(localized: .reviewDone) } != nil, "no end")
            _ = await SnapshotWindow.settle()
            shot(window, "review-done-closed")
        }
    }

    /// From its press Sync now spins and the head says so; refused, both
    /// are back
    @Test(arguments: [false, true])
    func syncNowAnswersItsPress(_ refused: Bool) async throws {
        let live = try Live()
        let id = live.ids[0]
        let path = "\(Self.list)/\(id)/sync"
        let gate = DemoGate([path])
        let window = try await open(DemoServices.model(.signedIn, gates: [gate], answers: [Self.list: try live.body, "\(Self.list)/\(id)": live.detail], failures: refused ? ["POST \(path)": 500] : [:]), "closed")
        defer { window.isHidden = true }
        _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-\(id)"] != nil }, limit: 300)
        _ = await SnapshotWindow.settle()
        let flight = try #require(PassFlightDriver.latest)
        flight.turn(to: id)
        _ = await SnapshotWindow.frames(until: { flight.settled == id }, limit: 180)
        _ = await SnapshotWindow.settle()
        let sync = try #require(flight.bar.sync)
        sync.run()
        if !refused {
            #expect(await words(window) { $0.contains("Syncing now") } != nil, "the head waits for the answer")
            #expect(flight.bar.sync?.isRunning == true)
            shot(window, "sync-pressed-closed")
        }
        await gate.open()
        _ = await SnapshotWindow.frames(until: { flight.bar.sync?.isRunning == false }, limit: 300)
        #expect(flight.bar.sync?.isRunning == false)
        #expect(AccessibilityTree.first(in: window) { $0.contains("Syncing now") } == nil)
    }

    /// A pass's line and face by its state: a later run keeps the face, the
    /// cue counts down with what's settled, opened it says its status
    @Test func aHeadSaysWhatIsLeft() throws {
        var json = try PassFramesTests.card("connections/linked.json", "netflix")
        json["review"] = 1203
        json["reviewCue"] = ["button": "Review", "line": "1,203 to review"]
        let card = try JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(json).utf8))
        let face = PassFace(card: card, now: .now)
        #expect(face.status.line == "1,203 to review" && face.slot == .review("Review"))
        #expect(face.openedStatus?.line == card.status.line(now: .now))
        #expect(PassFace(card: card, now: .now, reviewLeft: 1199).status.line == "1,199 to review")
        let done = PassFace(card: card, now: .now, reviewLeft: 0)
        #expect(done.slot == .none && done.status == face.openedStatus && done.openedStatus == nil)
        #expect(PassFace(card: card, now: .now, opened: true).status == face.openedStatus)
        json["sync"] = try PassFramesTests.card("connections/syncing.json", "netflix")["sync"]
        let again = try JSONDecoder().decode(ConnectionCard.self, from: Data(PassFramesTests.text(json).utf8))
        #expect(PassZoneKind(card: again, linking: false) == .live)
    }
}
