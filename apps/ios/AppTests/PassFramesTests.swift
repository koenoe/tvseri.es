import Core
import SwiftUI
import Testing
import UIKit
import WebKit
@testable import tvseries

extension WindowSuites {
    /// The passes' frames (closed slice, `passes-shots-r3/closed`), each
    /// drawn by the real screens on the contract's answers, for the
    /// screenshot pairs: `frame-<id>.png`. A frame's state the contract has
    /// no case for is the nearest case with its service or counts swapped.
    @MainActor
    struct PassFramesTests {
        @Test(arguments: [
            "w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", "w10", "w11", "w12", "sc2",
            "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "s11", "s11-since",
            "p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9",
            "x1", "x2", "x3", "x4", "x5", "x6",
        ])
        func frame(_ id: String) async throws {
            let scene = try Self.scene(id)
            SnapshotFrames.frames = [:]
            let window: UIWindow
            switch scene.place {
            case .home:
                window = try Self.home(id, pose: scene.pose)
            case .welcome:
                let model = DemoServices.model(.signedIn, gates: [scene.gate], answers: scene.answers, book: scene.book)
                await scene.gate.open()
                await model.refresh()
                window = try SnapshotWindow.show(WelcomeCover(run: WelcomeRun(at: .history, model: model), onClose: {}).environment(model), in: scene.pose)
            case let .settings(navigation, collapsed):
                let model = DemoServices.model(.signedIn, gates: [scene.gate], answers: scene.answers, book: scene.book)
                await scene.gate.open()
                await model.refresh()
                var navigation = navigation
                if collapsed { navigation.toggleSidebar() }
                window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: scene.pose.bar).environment(model), in: scene.pose)
            }
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            _ = await SnapshotWindow.settle()
            if let first = scene.waitFor {
                _ = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window, where: first) != nil }, limit: 300)
            }
            switch scene.act {
            case .none:
                break
            case .signIn, .issue:
                try await signIn(window, service: "Netflix", issue: scene.act == .issue, gate: scene.gate)
            case .showURL:
                await press(window, "Show")
            case let .write(label, then, confirm):
                // The real write: its toast, then the page read again on
                // the answer the write leaves. A confirm is the dialog's
                // button, the one that wasn't there before the press
                let before = Set(AccessibilityTree.elements(in: window) { $0 == confirm }.map { NSCoder.string(for: $0.accessibilityFrame) })
                await press(window, label) {
                    if let then, confirm == nil { scene.book[Self.connections] = then }
                }
                if let confirm {
                    var asked: NSObject?
                    _ = await SnapshotWindow.frames(until: {
                        asked = AccessibilityTree.elements(in: window) { $0 == confirm }.first { !before.contains(NSCoder.string(for: $0.accessibilityFrame)) }
                        return asked != nil
                    }, limit: 120)
                    _ = asked?.accessibilityActivate()
                    if let then { scene.book[Self.connections] = then }
                    _ = await SnapshotWindow.frames(20)
                }
                for label in scene.alsoPress {
                    _ = await SnapshotWindow.settle()
                    await press(window, label)
                }
            }
            _ = await SnapshotWindow.settle()
            if let target = scene.scroll {
                _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames.keys.contains { $0.hasPrefix(target) && !$0.hasPrefix("pass-status") && $0 != "pass-page" } }, limit: 120)
                Self.scroll(window, to: target)
            }
            _ = await SnapshotWindow.settle()
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "frame-\(id).png"))
        }

        // MARK: Motion

        /// The passes' moments on the real screens, closed, one run each:
        /// no frame missed once the change has landed. Each counts from the
        /// change (an answer let through, a tap) and records its numbers.
        @Test func aPassIssuesWithoutADroppedFrame() async throws {
            SnapshotFrames.frames = [:]
            let none = try Self.json("connections/none.json")
            let gate = DemoGate([Self.connections])
            let book = DemoBook()
            let model = DemoServices.model(.signedIn, gates: [gate], answers: [Self.connections: try Self.text(none)], book: book)
            await gate.open()
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: SnapshotWindow.closed.bar).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            _ = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0.hasPrefix("Netflix") } != nil }, limit: 300)
            _ = await SnapshotWindow.settle()
            try await signIn(window, service: "Netflix", issue: true, gate: gate)
            _ = await SnapshotWindow.settle()
            book[Self.connections] = try Self.text(Self.with(none, try Self.card("connections/first-sync.json", "netflix")))
            let frames = FrameGaps()
            await gate.open()
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-netflix"] != nil }, limit: 300)
            await SnapshotWindow.frames(60)
            let report = frames.stop()
            Measures.record("pass issue closed: \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped, longest \(report.longest.ms) ms at \(report.longestAt); drops [\(report.dropsLine)]")
            #expect(SnapshotFrames.frames["pass-netflix"] != nil, "the pass never issued")
            #expect(report.droppedAfterFirst == 0, "\(report.droppedAfterFirst) dropped as the pass issued (longest \(report.longest.ms) ms at \(report.longestAt))")
        }

        @Test func aPassBehindLiftsToTheFrontWithoutADroppedFrame() async throws {
            let none = try Self.json("connections/none.json")
            let live = try Self.card("connections/linked.json", "netflix")
            let page = Self.with(Self.with(none, live), Self.retarget(live, to: none, "prime"))
            let prewarms = PassPrewarmRuns.finished
            let window = try await Self.settings(page)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames.keys.filter { $0.hasPrefix("pass-") && !$0.hasPrefix("pass-status") }.count >= 2 }, limit: 300)
            _ = await SnapshotWindow.settle()
            // At rest, the page's prewarm done: a lift pressed inside it
            // paid the cold wallet's 29 ms (17 Dec); after, 16 ms each time
            let warmed = await SnapshotWindow.frames(until: { PassPrewarmRuns.finished > prewarms }, limit: 120)
            #expect(warmed, "the page's pass prewarm never finished")
            // The topmost pass is behind: its head, a button
            let passes = SnapshotFrames.frames.filter { $0.key.hasPrefix("pass-") && !$0.key.hasPrefix("pass-status") && $0.key != "pass-page" }
            let behind = try #require(passes.min { $0.value.minY < $1.value.minY })
            // Behind, a pass shows only its head: the top of its frame (it
            // takes the front one's height, under the front pass)
            let headBand = CGRect(x: behind.value.minX, y: behind.value.minY, width: behind.value.width, height: 60)
            let head = try #require(AccessibilityTree.elements(in: window) { _ in true }.first {
                $0.accessibilityTraits.contains(.button) && headBand.contains(CGPoint(x: $0.accessibilityFrame.midX, y: $0.accessibilityFrame.midY))
            }, "no head on \(behind.key)")
            let frames = FrameGaps()
            let clock = ContinuousClock()
            let start = clock.now
            _ = head.accessibilityActivate()
            let activation = start.duration(to: clock.now)
            await SnapshotWindow.frames(60)
            let report = frames.stop()
            let lifted = SnapshotFrames.frames[behind.key].map { $0.minY > behind.value.minY } ?? false
            Measures.record("pass lift closed: \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped, longest \(report.longest.ms) ms at \(report.longestAt); drops [\(report.dropsLine)]; the activation call itself \(activation.ms) ms")
            #expect(lifted, "\(behind.key) never came to the front")
            #expect(report.droppedAfterFirst == 0, "\(report.droppedAfterFirst) dropped as the pass lifted (longest \(report.longest.ms) ms at \(report.longestAt))")
        }

        @Test func theCountsRollWithoutADroppedFrame() async throws {
            SnapshotFrames.frames = [:]
            let none = try Self.json("connections/none.json")
            // A run asked for just now: the poll reads every 5 s in its first minute
            let syncing = Self.runningNow(try Self.card("connections/syncing.json", "netflix"))
            let book = DemoBook()
            let model = DemoServices.model(.signedIn, answers: [Self.connections: try Self.text(Self.with(none, syncing))], book: book)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            // The poll reads only in an active scene; the test host's isn't
            let host = SettingsHost(navigation: navigation, bar: SnapshotWindow.closed.bar).environment(model).environment(\.scenePhase, .active)
            let window = try SnapshotWindow.show(host, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-netflix"] != nil }, limit: 300)
            _ = await SnapshotWindow.settle()
            // The run counts on (12 to 19); the poll reads it
            book[Self.connections] = try Self.text(Self.with(none, Self.counted(syncing, by: 7)))
            let frames = FrameGaps()
            let rolled = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0.contains("19") } != nil }, limit: 600)
            await SnapshotWindow.frames(60)
            let report = frames.stop()
            Measures.record("counts roll closed: \(report.frames) frames at \(Int(report.rate)) Hz, \(report.dropped) dropped, longest \(report.longest.ms) ms at \(report.longestAt); drops [\(report.dropsLine)]")
            #expect(rolled, "the counts never changed")
            #expect(report.dropped == 0, "\(report.dropped) dropped as the counts rolled: \(report.dropsLine)")
        }

        @Test func theWelcomePushesToTheHistoryStepWithoutADroppedFrame() async throws {
            SnapshotFrames.frames = [:]
            let answer = try Self.contract("welcome-history/just-linked.json")
            let history = try JSONDecoder().decode(WelcomeHistory.self, from: Data(answer.utf8))
            let model = DemoServices.model(.signedIn, answers: [Self.welcomeHistory: answer])
            await model.refresh()
            let window = try SnapshotWindow.show(WelcomeCover(run: WelcomeRun(at: .username, model: model), onClose: {}).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            var next: NSObject?
            _ = await SnapshotWindow.frames(until: {
                next = AccessibilityTree.first(in: window) { $0 == "Continue" }
                return next.map { !$0.accessibilityTraits.contains(.notEnabled) } ?? false
            }, limit: 300)
            _ = await SnapshotWindow.settle()
            let frames = FrameGaps()
            _ = try #require(next, "no Continue on the username step").accessibilityActivate()
            let arrived = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == history.foot.label } != nil }, limit: 300)
            await SnapshotWindow.frames(40)
            let report = frames.stop()
            Measures.record("welcome push closed: \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped, longest \(report.longest.ms) ms at \(report.longestAt); drops [\(report.dropsLine)]")
            #expect(arrived, "the history step never came")
            #expect(report.droppedAfterFirst == 0, "\(report.droppedAfterFirst) dropped pushing to the history step (longest \(report.longest.ms) ms at \(report.longestAt))")
        }

        /// Home's answer landing with the strip against the same landing
        /// without it: the strip may add no missed frame to Home's own
        /// Continue watching on Home's answer, then its first sync's strip
        /// arriving over it: the frames from the arrival on
        private func stripArrival() async throws -> FrameGaps.Report {
            SnapshotFrames.frames = [:]
            let me = try JSONDecoder().decode(HomeMe.self, from: Data(Self.contract("home-me/member-first-sync.json").utf8))
            let arrival = StripArrival()
            let model = DemoServices.model(.signedIn)
            let window = try SnapshotWindow.show(StripArrivalFrame(me: me, arrival: arrival).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            let frames = FrameGaps()
            // The display link ticking first: an arrival before its first
            // tick would sit in `firstFrame`, outside the gaps
            await SnapshotWindow.frames(4)
            arrival.on = true
            let landed = await SnapshotWindow.frames(until: { SnapshotFrames.frames["home-sync-strip"] != nil }, limit: 120)
            #expect(landed, "the strip never landed")
            await SnapshotWindow.frames(40)
            return frames.stop()
        }

        /// The strip arriving over Continue watching, five times: the
        /// median arrival's missed time, past the frames' own, stays under
        /// half a frame. Measured on Home's whole landing it couldn't be
        /// told apart: Home's own landing (110–250 ms, then a 25–60 ms drop
        /// in most runs, with or without the strip) swung the comparison by
        /// ±40 ms, and a 30 ms block in the strip didn't move it (17 Dec).
        /// Alone, 14 of 15 arrivals missed nothing (the 15th, the process's
        /// first, 97 ms cold: the median's to drop), and that 30 ms block
        /// cost 25–33 ms in every one.
        @Test func theHomeStripLandsWithoutADroppedFrame() async throws {
            var costs: [Int] = []
            var lines: [String] = []
            for _ in 0..<5 {
                let report = try await stripArrival()
                let frame = Int((1000 / report.rate).rounded())
                costs.append(report.drops.reduce(0) { $0 + $1.ms - frame })
                lines.append("[\(report.dropsLine)]")
            }
            let median = costs.sorted()[costs.count / 2]
            Measures.record("home strip arrival closed: missed \(costs) ms, median \(median); drops \(lines.joined(separator: " "))")
            #expect(median < 8, "the strip's arrival missed \(median) ms (median of \(costs)); drops \(lines.joined(separator: " "))")
        }

        /// Finish setting up's × (spec §1.9): the card goes and the stamp is
        /// sent; Undo brings it back; a refused stamp brings it back too
        @Test(arguments: [false, true])
        func closingSetupTakesTheCardAwayAndUndoBringsItBack(_ refused: Bool) async throws {
            let setup = try #require(try Self.historyNext())
            let close = setup.close
            let model = DemoServices.model(.signedIn, failures: refused ? ["PUT /api/app/me/welcome": 500] : [:])
            await model.refresh()
            let synced = try JSONDecoder().decode(HomeMe.self, from: Data(Self.contract("home-me/member-synced.json").utf8))
            let section = ContinueWatchingSection(continueWatching: synced.continueWatching, syncNote: synced.syncNote, onOpenSyncNote: { _ in })
            let window = try SnapshotWindow.show(HomeFrame(setup: setup, section: section).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            await press(window, close.label)
            _ = await SnapshotWindow.frames(30)
            if refused {
                #expect(!model.setupClosed, "a refused close left the card away")
                return
            }
            #expect(model.setupClosed)
            #expect(AccessibilityTree.first(in: window) { $0 == setup.action } == nil, "the card stayed")
            await press(window, close.undo)
            _ = await SnapshotWindow.frames(30)
            #expect(!model.setupClosed)
            #expect(AccessibilityTree.first(in: window) { $0 == setup.action } != nil, "Undo didn't bring the card back")
        }

        /// A service not linked whose syncs remembered titles (`notThisShow`):
        /// its row opens to those titles and Connect, not the sign-in
        @Test func aServiceNotLinkedWithRememberedTitlesOpensToThem() async throws {
            var netflix = try Self.card("connections/none.json", "netflix")
            netflix["notThisShow"] = 1
            let page = Self.with(try Self.json("connections/none.json"), netflix)
            let detail = try Self.json("connection-detail/not-this-show.json")
            let list = try #require(detail["notThisShow"] as? [String: Any])
            let model = DemoServices.model(.signedIn, answers: [Self.connections: try Self.text(page), "/api/app/me/connections/netflix": try Self.text(detail)])
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: SnapshotWindow.closed.bar).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            await press(window, "Netflix")
            let title = try #require(list["title"] as? String)
            let opened = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0.hasPrefix(title) } != nil }, limit: 300)
            #expect(opened, "the row didn't open to \(title)")
            #expect(AccessibilityTree.first(in: window) { $0 == netflix["connect"] as? String } != nil, "no Connect on the page")
            #expect(window.rootViewController?.presentedViewController == nil, "the sign-in opened instead")
        }

        /// A live pass's page says how far back its first sync read, read
        /// only: a day written out, or Everything's line; never the picker
        @Test(arguments: ["linked-since", "linked-everything"])
        func aLivePassSaysHowFarBackReadOnly(_ file: String) async throws {
            let page = try Self.json("connections/\(file).json")
            let netflix = try Self.card("connections/\(file).json", "netflix")
            let since = try #require((netflix["sync"] as? [String: Any])?["since"] as? [String: Any])
            let title = try #require(since["title"] as? String)
            let line = try #require(since["line"] as? String)
            let model = DemoServices.model(.signedIn, answers: [Self.connections: try Self.text(page)])
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            navigation.openPass("netflix")
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: SnapshotWindow.closed.bar).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let shown = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0.hasPrefix(title) } != nil }, limit: 300)
            #expect(shown, "no \(title) row")
            let row = AccessibilityTree.first(in: window) { $0.hasPrefix(title) }?.accessibilityLabel ?? ""
            if since["at"] is NSNull {
                #expect(row.contains(line), "Everything's line missing: \(row)")
            } else {
                #expect(!row.contains("{day}") && row.contains("to today"), "the day isn't written out: \(row)")
            }
            let scope = try #require(try Self.card("connections/first-sync.json", "netflix")["scope"] as? [String: Any])
            let words = try #require(scope["words"] as? [String: Any])
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix(words["everything"] as? String ?? "\u{0}") } == nil, "the picker shows on a live pass")
        }

        private static func settings(_ page: [String: Any]) async throws -> UIWindow {
            let model = DemoServices.model(.signedIn, answers: [connections: try text(page)])
            await model.refresh()
            SnapshotFrames.frames = [:]
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: SnapshotWindow.closed.bar).environment(model), in: SnapshotWindow.closed)
            AccessibilityTree.enable()
            return window
        }

        private static func runningNow(_ card: [String: Any]) -> [String: Any] {
            var card = card
            if var sync = card["sync"] as? [String: Any] {
                sync["running"] = (Date.now.timeIntervalSince1970 * 1000).rounded()
                card["sync"] = sync
            }
            return card
        }

        /// The run `by` further on, in every count
        private static func counted(_ card: [String: Any], by more: Int) -> [String: Any] {
            var card = card
            if var sync = card["sync"] as? [String: Any] {
                sync["counts"] = (sync["counts"] as? [[String: Any]] ?? []).map { count in
                    var count = count
                    count["count"] = (count["count"] as? Int ?? 0) + more
                    return count
                }
                card["sync"] = sync
            }
            return card
        }

        // MARK: Scenes

        @MainActor
        struct Scene {
            enum Place {
                case welcome
                case settings(SettingsNavigation, collapsed: Bool)
                case home
            }

            enum Act: Equatable {
                case none, signIn, issue, showURL
                /// Press `label` (and `confirm` in its dialog), the page's
                /// next answer `then`
                case write(String, then: String?, confirm: String?)
            }

            var place: Place
            var pose = SnapshotWindow.closed
            var answers: [String: String] = [:]
            var act = Act.none
            var scroll: String?
            var waitFor: ((String) -> Bool)?
            var book = DemoBook()
            /// Pressed once the write has landed (Plex's Show, Copy)
            var alsoPress: [String] = []
            /// Holds the page's answer once the sign-in's Done is pressed,
            /// so the pass stays issuing
            var gate = DemoGate(["/api/app/me/connections", "/api/app/welcome/history"])
        }

        private static let connections = "/api/app/me/connections"
        private static let welcomeHistory = "/api/app/welcome/history"
        private static let plexURL = "/api/app/me/plex/url"

        private static func scene(_ id: String) throws -> Scene {
            let wide = SnapshotWindow.wide
            let tall = SnapshotWindow.tall
            func settings(_ page: [String: Any], open: String? = nil, pose: SnapshotWindow.Pose = SnapshotWindow.closed, collapsed: Bool = false, scroll: String? = nil, more: [String: String] = [:]) throws -> Scene {
                var navigation = SettingsNavigation()
                navigation.open(.connectedApps)
                if let open { navigation.openPass(open) }
                var answers = [connections: try text(page)]
                answers["/api/app/me/connections/netflix"] = try contract("connection-detail/live.json")
                answers.merge(more) { $1 }
                let scene = Scene(place: .settings(navigation, collapsed: collapsed), pose: pose, answers: answers, scroll: scroll)
                // Plex's page reads its latest marks; its writes answer the card
                scene.book["GET /api/app/me/plex"] = try contract("plex/live.json")
                return scene
            }
            func welcome(_ page: [String: Any], scroll: String? = nil) throws -> Scene {
                Scene(place: .welcome, answers: [welcomeHistory: try text(page)], scroll: scroll)
            }
            let none = try json("connections/none.json")
            let nothing = try json("welcome-history/nothing-linked.json")
            let scope = try card("connections/first-sync.json", "netflix")
            let syncing = try card("connections/syncing.json", "netflix")
            let live = try card("connections/linked.json", "netflix")
            let started = zeroed(syncing)
            let justLinked = try json("welcome-history/just-linked.json")
            func foot(_ page: [String: Any], _ line: String, primary: Bool) -> [String: Any] {
                setting(page, "foot", ["label": "Go to Home", "line": line, "primary": primary])
            }
            let twoLive = wallet(with(with(none, live), retarget(live, to: none, "prime")), ["netflix", "prime"], front: "netflix")
            func plex(_ file: String) throws -> Any { try json("connections/\(file).json")["plex"] ?? NSNull() }
            /// Plex's card from `file`, a pass in front once it has its URL
            func withPlex(_ page: [String: Any], _ file: String) throws -> [String: Any] {
                let card = try plex(file)
                let page = setting(page, "plex", card)
                guard (card as? [String: Any])?["state"] as? String != "none" else { return page }
                let order = ((page["wallet"] as? [String: Any])?["order"] as? [String] ?? []).filter { $0 != PassFace.plex } + [PassFace.plex]
                return wallet(page, order, front: PassFace.plex)
            }

            switch id {
            case "w1": return try welcome(nothing)
            case "w2": var s = try welcome(blank(nothing)); s.act = .signIn; return s
            case "w3": var s = try welcome(blank(nothing)); s.act = .issue; return s
            case "w4": return try welcome(setting(with(nothing, scope), "foot", justLinked["foot"] ?? NSNull()))
            case "w5": return try welcome(foot(with(nothing, started), "Your history keeps coming in.", primary: true))
            case "w6": return try welcome(foot(with(nothing, syncing), "Your history keeps coming in.", primary: true))
            case "w7": return try welcome(foot(with(with(nothing, syncing), retarget(scope, to: nothing, "prime")), "Your history keeps coming in.", primary: false), scroll: "pass-")
            case "w8": return try welcome(foot(wallet(with(with(nothing, live), retarget(scope, to: nothing, "prime")), ["netflix", "prime"], front: "netflix"), "Your history keeps coming in.", primary: false), scroll: "pass-")
            case "w9", "w10", "w11", "w12": return Scene(place: .home)
            case "sc2":
                // Setup closed (§1.9): the card gone, Home moved up, the toast
                var s = Scene(place: .home)
                s.act = .write("Close Finish setting up", then: nil, confirm: nil)
                return s
            case "s1":
                return Scene(place: .settings(SettingsNavigation(), collapsed: false), answers: [connections: try text(none)])
            case "s2": return try settings(none)
            case "s3": var s = try settings(blank(none)); s.act = .signIn; return s
            case "s4": var s = try settings(blank(none)); s.act = .issue; return s
            case "s5": return try settings(with(none, scope))
            case "s6": return try settings(with(none, started))
            case "s7": return try settings(with(none, syncing))
            case "s8": return try settings(with(with(none, syncing), retarget(scope, to: none, "prime")), scroll: "pass-")
            case "s9": return try settings(wallet(with(with(none, live), retarget(scope, to: none, "prime")), ["netflix", "prime"], front: "netflix"), scroll: "pass-")
            case "s10", "x1": return try settings(twoLive)
            case "s11", "x4": return try settings(twoLive, open: "netflix")
            // No board frame: s11 with How far back read only (linked-since)
            case "s11-since": return try settings(json("connections/linked-since.json"), open: "netflix")
            case "p1": return try welcome(nothing, scroll: "plex-group")
            case "p2": return try settings(with(none, live), scroll: "plex-group")
            case "p3":
                // Create my Plex URL pressed: its toast, the pass issued
                var s = try settings(with(none, live), scroll: "pass-")
                s.act = .write("Plex", then: try text(try withPlex(with(none, live), "plex-wait")), confirm: nil)
                return s
            case "p4":
                var s = try settings(try withPlex(with(none, live), "plex-wait"), scroll: "pass-", more: [plexURL: try contract("plex-url/url.json")])
                s.act = .write("Show", then: nil, confirm: nil)
                s.alsoPress = ["Copy"]
                return s
            case "p5": return try settings(try withPlex(with(none, live), "plex-receiving"), scroll: "pass-")
            case "p6":
                // Paused on Plex's page: its toast with Undo, the pass's
                // switch on and its last scrobble
                var paused = try plex("plex-paused") as? [String: Any] ?? [:]
                paused["lastWatched"] = (try plex("plex-receiving") as? [String: Any])?["lastWatched"] ?? NSNull()
                var s = try settings(try withPlex(with(none, live), "plex-receiving"), open: PassFace.plex)
                s.act = .write("Pause scrobbling", then: try text(wallet(setting(with(none, live), "plex", paused), ["netflix", PassFace.plex], front: PassFace.plex)), confirm: nil)
                return s
            case "p7": return try settings(try withPlex(with(none, live), "plex-broken"), scroll: "pass-")
            case "p8":
                // Fixed: a new URL made from the broken pass, then shown
                var s = try settings(try withPlex(with(none, live), "plex-broken"), scroll: "pass-", more: [plexURL: try contract("plex-url/url.json")])
                s.act = .write("Create a new URL", then: try text(try withPlex(with(none, live), "plex-wait")), confirm: "Create a new URL")
                s.alsoPress = ["Show"]
                return s
            case "p9": return try settings(wallet(setting(twoLive, "plex", try plex("plex-receiving")), ["plex", "netflix", "prime"], front: "netflix"))
            case "x2": return try settings(twoLive, pose: wide, collapsed: true)
            case "x3": return try settings(twoLive, open: "netflix", pose: wide, collapsed: true)
            case "x5": return try settings(twoLive, open: "netflix", pose: wide)
            case "x6": return try settings(twoLive, open: "netflix", pose: tall)
            default: throw FrameError.unknown(id)
            }
        }

        /// Home's frames: Continue watching with the strip running (w9),
        /// done (w10), the next morning's note (w11), and Finish setting up
        /// (w12) above it
        private static func home(_ id: String, pose: SnapshotWindow.Pose) throws -> UIWindow {
            let model = DemoServices.model(.signedIn)
            let first = try JSONDecoder().decode(HomeMe.self, from: Data(contract("home-me/member-first-sync.json").utf8))
            let synced = try JSONDecoder().decode(HomeMe.self, from: Data(contract("home-me/member-synced.json").utf8))
            let section: ContinueWatchingSection
            switch id {
            case "w9":
                section = ContinueWatchingSection(continueWatching: first.continueWatching, syncStrip: first.syncStrip, onOpenSyncNote: { _ in })
            case "w10":
                var me = try json("home-me/member-first-sync.json")
                if var strip = me["syncStrip"] as? [String: Any] {
                    strip["kind"] = "first-done"
                    strip["count"] = 12
                    let poster = (strip["posters"] as? [[String: Any]])?.first ?? [:]
                    strip["posters"] = [poster, poster.merging(["seriesId": 1, "title": "Severance"]) { $1 }, poster.merging(["seriesId": 2, "title": "Slow Horses"]) { $1 }]
                    strip["title"] = [["at": NSNull(), "kind": "strong", "text": "Netflix"], ["at": NSNull(), "kind": "text", "text": " · first sync done"]]
                    strip["line"] = [["at": NSNull(), "kind": "strong", "text": "12 episodes"], ["at": NSNull(), "kind": "text", "text": " from 3 series"]]
                    me["syncStrip"] = strip
                }
                let done = try JSONDecoder().decode(HomeMe.self, from: Data(text(me).utf8))
                section = ContinueWatchingSection(continueWatching: done.continueWatching, syncStrip: done.syncStrip, onOpenSyncNote: { _ in })
            default:
                section = ContinueWatchingSection(continueWatching: synced.continueWatching, syncNote: synced.syncNote, onOpenSyncNote: { _ in })
            }
            let setup = id == "w12" || id == "sc2" ? try historyNext() : nil
            let view = HomeFrame(setup: setup, section: section)
                .background(Color(.ground))
                .environment(model)
            return try SnapshotWindow.show(view, in: pose)
        }

        /// Finish setting up with only the history left (the frames' w12):
        /// the contract's day-zero card, its first four parts done
        private static func historyNext() throws -> AppSetup? {
            func find(_ value: Any) -> [String: Any]? {
                if let object = value as? [String: Any] {
                    if let setup = object["setup"] as? [String: Any] { return setup }
                    for child in object.values { if let found = find(child) { return found } }
                }
                if let array = value as? [Any] { for child in array { if let found = find(child) { return found } } }
                return nil
            }
            guard var setup = find(try json("profile-overview/day-zero.json")) else { return nil }
            setup["bars"] = ["services", "watching", "watched", "username", "history"].map { ["done": $0 != "history", "part": $0] }
            setup["doneCount"] = 4
            setup["count"] = "4 of 5 done"
            setup["next"] = "history"
            setup["heading"] = "Bring in your watch history"
            setup["body"] = "Connect a service and every episode you’ve watched there comes in with its date, then each new one as you watch."
            setup["action"] = "Connect a service"
            setup["line"] = "Your history next · 4 of 5 done"
            return try JSONDecoder().decode(AppSetup.self, from: Data(text(setup).utf8))
        }

        private func press(_ window: UIWindow, _ label: String, then: () -> Void = {}) async {
            var found: NSObject?
            _ = await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window) { $0.hasPrefix(label) }
                return found != nil
            }, limit: 120)
            _ = found?.accessibilityActivate()
            then()
            _ = await SnapshotWindow.frames(20)
        }

        // MARK: The sign-in

        /// Connect Netflix's sheet on a blank page; with `issue`, the
        /// session's cookie set and Done pressed, the page's next answer
        /// held so the pass stays issuing
        private func signIn(_ window: UIWindow, service: String, issue: Bool, gate: DemoGate) async throws {
            let row = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix(service) }, "no \(service) row")
            _ = row.accessibilityActivate()
            var web: WKWebView?
            _ = await SnapshotWindow.frames(until: {
                web = Self.webView(in: window)
                return web != nil
            }, limit: 600)
            _ = await SnapshotWindow.settle()
            guard issue, let web else { return }
            let cookie = try #require(HTTPCookie(properties: [.name: "NetflixId", .value: "test-only", .domain: ".netflix.com", .path: "/"]))
            await web.configuration.websiteDataStore.httpCookieStore.setCookie(cookie)
            _ = try #require(window.rootViewController?.presentedViewController, "no sign-in")
            var done: NSObject?
            _ = await SnapshotWindow.frames(until: {
                done = AccessibilityTree.first(in: window) { $0 == "Done" }
                return done.map { !$0.accessibilityTraits.contains(.notEnabled) } ?? false
            }, limit: 300)
            await gate.close()
            _ = try #require(done, "no Done").accessibilityActivate()
            _ = await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController == nil }, limit: 600)
        }

        private static func webView(in window: UIWindow) -> WKWebView? {
            guard let root = window.rootViewController?.presentedViewController?.view else { return nil }
            var stack: [UIView] = [root]
            while let view = stack.popLast() {
                if let web = view as? WKWebView { return web }
                stack.append(contentsOf: view.subviews)
            }
            return nil
        }

        // MARK: Answers

        enum FrameError: Error { case unknown(String), missing(String) }

        private static func contract(_ path: String) throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try String(contentsOf: file, encoding: .utf8)
        }

        private static func json(_ path: String) throws -> [String: Any] {
            guard let object = try JSONSerialization.jsonObject(with: Data(contract(path).utf8)) as? [String: Any] else { throw FrameError.missing(path) }
            return object
        }

        private static func text(_ object: [String: Any]) throws -> String {
            String(decoding: try JSONSerialization.data(withJSONObject: object), as: UTF8.self)
        }

        private static func card(_ path: String, _ id: String) throws -> [String: Any] {
            guard let card = (try json(path)["cards"] as? [[String: Any]])?.first(where: { $0["id"] as? String == id }) else { throw FrameError.missing("\(path) \(id)") }
            return card
        }

        /// The page with `card` in its service's place
        /// The page with `card` in its service's place; linked, it joins the
        /// wallet last and in front (the newest activity), as the server's
        /// `walletOf` puts a link just made
        private static func with(_ page: [String: Any], _ card: [String: Any]) -> [String: Any] {
            var page = page
            let cards = (page["cards"] as? [[String: Any]] ?? []).map { $0["id"] as? String == card["id"] as? String ? card : $0 }
            page["cards"] = cards
            guard let id = card["id"] as? String, card["state"] as? String != "none" else { return page }
            var order = ((page["wallet"] as? [String: Any])?["order"] as? [String] ?? []).filter { $0 != id }
            order.append(id)
            return wallet(page, order, front: id)
        }

        private static func wallet(_ page: [String: Any], _ order: [String], front: String?) -> [String: Any] {
            setting(page, "wallet", ["front": front as Any? ?? NSNull(), "order": order])
        }

        private static func setting(_ page: [String: Any], _ key: String, _ value: Any) -> [String: Any] {
            var page = page
            page[key] = value
            return page
        }

        /// A card's state on another service: its identity (id, name, logo,
        /// colours, sign-in, words) from the page, its state from `card`,
        /// with the first service's name swapped in its words
        private static func retarget(_ card: [String: Any], to page: [String: Any], _ id: String) -> [String: Any] {
            guard let target = (page["cards"] as? [[String: Any]])?.first(where: { $0["id"] as? String == id }) else { return card }
            let from = card["name"] as? String ?? ""
            let name = target["name"] as? String ?? ""
            func swap(_ value: Any) -> Any {
                if let string = value as? String { return string.replacing(from, with: name) }
                if let array = value as? [Any] { return array.map(swap) }
                if let object = value as? [String: Any] { return object.mapValues(swap) }
                return value
            }
            var moved = (swap(card) as? [String: Any]) ?? card
            for key in ["id", "name", "logo", "colours", "signIn", "connect", "steps"] {
                moved[key] = target[key] ?? NSNull()
            }
            return moved
        }

        /// A run just started: every count 0, nothing brought in yet
        private static func zeroed(_ card: [String: Any]) -> [String: Any] {
            var card = card
            if var sync = card["sync"] as? [String: Any] {
                sync["counts"] = (sync["counts"] as? [[String: Any]] ?? []).map { count in
                    var count = count
                    count["count"] = 0
                    return count
                }
                card["sync"] = sync
            }
            if var brought = card["broughtIn"] as? [String: Any] {
                brought["count"] = 0
                brought["posters"] = [Any]()
                card["broughtIn"] = brought
            }
            return card
        }

        /// The sign-in pages blank: nothing leaves the test
        private static func blank(_ page: [String: Any]) throws -> [String: Any] {
            guard let object = try JSONSerialization.jsonObject(with: Data(text(page).replacing("https://www.netflix.com/", with: "about:blank").utf8)) as? [String: Any] else { return page }
            return object
        }

        private static func scroll(_ window: UIWindow, to frameName: String) {
            // "pass-": the wallet's topmost pass, as the frames put the
            // wallet's top 89 under the bar; never a status line or the page
            let named = SnapshotFrames.frames.filter { $0.key.hasPrefix(frameName) && !$0.key.hasPrefix("pass-status") && $0.key != "pass-page" }
            guard let target = named.values.min(by: { $0.minY < $1.minY }) else { return }
            var scrolls: [UIScrollView] = []
            func walk(_ view: UIView) {
                if let scroll = view as? UIScrollView, scroll.contentSize.height > scroll.bounds.height + 1 { scrolls.append(scroll) }
                view.subviews.forEach(walk)
            }
            walk(window)
            guard let scroll = scrolls.max(by: { $0.contentSize.height < $1.contentSize.height }) else { return }
            let y = min(max(0, scroll.contentOffset.y + target.minY - 89), scroll.contentSize.height - scroll.bounds.height + scroll.adjustedContentInset.bottom)
            scroll.setContentOffset(CGPoint(x: 0, y: y), animated: false)
        }
    }
}

/// Home's personal top as the frames draw it: Finish setting up (gone once
/// closed, as Home's feed does) over Continue watching, and the app's toast
private struct HomeFrame: View {
    let setup: AppSetup?
    let section: ContinueWatchingSection

    @Environment(AppModel.self) private var model
    @State private var toast = ToastCenter()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s32) {
                if let setup, !model.setupClosed {
                    FinishSettingUpRow(setup: setup)
                        .padding(.horizontal, Spacing.page)
                        .transition(.setupCard(reduceMotion: false))
                }
                section
            }
            .padding(.top, Spacing.s24)
        }
        .overlay { ToastOverlay(center: toast) }
        .environment(\.toastCenter, toast)
    }
}

@MainActor @Observable
private final class StripArrival {
    var on = false
}

/// Home's Continue watching, the strip let in by `arrival`
private struct StripArrivalFrame: View {
    let me: HomeMe
    let arrival: StripArrival

    var body: some View {
        ScrollView {
            ContinueWatchingSection(continueWatching: me.continueWatching, syncStrip: arrival.on ? me.syncStrip : nil, onOpenSyncNote: { _ in })
                .padding(.top, Spacing.s24)
        }
        .background(Color(.ground))
    }
}
