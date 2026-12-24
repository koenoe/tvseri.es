import Core
import SwiftUI
import Testing
import UIKit
import WebKit
@testable import tvseries

extension WindowSuites {
    /// The passes' motion and first presses, on the real screens and the
    /// contract's answers. A state the contract has no case for is the
    /// nearest case with its service or counts swapped.
    @MainActor
    struct PassFramesTests {
        /// A sign-in opened here never leaves the phone
        @Test func aSignInsPageIsABlankOne() throws {
            let page = try Self.blank(Self.json("connections/none"))
            let addresses = (page["cards"] as? [[String: Any]] ?? []).compactMap { ($0["signIn"] as? [String: Any])?["url"] as? String }
            #expect(!addresses.isEmpty && addresses.allSatisfy { $0 == "about:blank" }, "\(addresses)")
        }

        // MARK: Motion

        /// The passes' moments on the real screens, closed, one run each:
        /// no frame missed once the change has landed. Each counts from the
        /// change (an answer let through, a tap) and records its numbers.
        @Test func aPassIssuesWithoutADroppedFrame() async throws {
            let none = try Self.blank(Self.json("connections/none"))
            let gate = DemoGate([Self.connections])
            let book = DemoBook()
            let model = DemoServices.model(.signedIn, gates: [gate], answers: [Self.connections: try Self.text(none)], book: book)
            await gate.open()
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            _ = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0.hasPrefix("Netflix") } != nil }, limit: 300)
            _ = await SnapshotWindow.settle()
            try await signIn(window, gate: gate)
            _ = await SnapshotWindow.settle()
            book[Self.connections] = try Self.text(Self.with(none, try Self.card("connections/first-sync", "netflix")))
            let frames = FrameGaps()
            await gate.open()
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-netflix"] != nil }, limit: 300)
            await SnapshotWindow.frames(60)
            let report = frames.stop()
            Measures.record("pass issue closed: \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped, longest \(report.longest.ms) ms at \(report.longestAt); drops [\(report.dropsLine)]")
            #expect(SnapshotFrames.frames["pass-netflix"] != nil, "the pass never issued")
            #expect(report.droppedAfterFirst == 0, "\(report.droppedAfterFirst) dropped as the pass issued (longest \(report.longest.ms) ms at \(report.longestAt))")
        }

        @Test func theCountsRollWithoutADroppedFrame() async throws {
            let none = try Self.json("connections/none")
            // A run asked for just now: the poll reads every 5 s in its first minute
            let syncing = Self.runningNow(try Self.card("connections/syncing", "netflix"))
            let book = DemoBook()
            let model = DemoServices.model(.signedIn, answers: [Self.connections: try Self.text(Self.with(none, syncing))], book: book)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            // The poll reads only in an active scene; the test host's isn't
            let host = SettingsHost(navigation: navigation).environment(model).environment(\.scenePhase, .active)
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
            let answer = TestPictures.answer("welcome-history/just-linked")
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

        /// Continue watching on Home's answer, then its first sync's strip
        /// arriving over it: the frames from the arrival on
        private func stripArrival() async throws -> FrameGaps.Report {
            let me = try JSONDecoder().decode(HomeMe.self, from: Data(TestPictures.answer("home-me/member-first-sync").utf8))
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
            let setup = try AppSetup.atHistory()
            let close = setup.close
            let model = DemoServices.model(.signedIn, failures: refused ? ["PUT /api/app/me/welcome": 500] : [:])
            await model.refresh()
            let synced = try JSONDecoder().decode(HomeMe.self, from: Data(TestPictures.answer("home-me/member-synced").utf8))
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
            var netflix = try Self.card("connections/none", "netflix")
            netflix["notThisShow"] = 1
            let page = Self.with(try Self.json("connections/none"), netflix)
            let detail = try Self.json("connection-detail/not-this-show")
            let list = try #require(detail["notThisShow"] as? [String: Any])
            let model = DemoServices.model(.signedIn, answers: [Self.connections: try Self.text(page), "/api/app/me/connections/netflix": try Self.text(detail)])
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: SnapshotWindow.closed)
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
            let page = try Self.json("connections/\(file)")
            let netflix = try Self.card("connections/\(file)", "netflix")
            let since = try #require((netflix["sync"] as? [String: Any])?["since"] as? [String: Any])
            let title = try #require(since["title"] as? String)
            let line = try #require(since["line"] as? String)
            let model = DemoServices.model(.signedIn, answers: [Self.connections: try Self.text(page)])
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            navigation.openPass("netflix")
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let shown = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == title } != nil }, limit: 300)
            #expect(shown, "no \(title) block")
            let row = AccessibilityTree.first(in: window) { $0 == title }?.accessibilityValue ?? ""
            if since["at"] is NSNull {
                #expect(row.contains(line), "Everything's line missing: \(row)")
            } else {
                #expect(!row.contains("{day}") && row.contains("to today"), "the day isn't written out: \(row)")
            }
            let scope = try #require(try Self.card("connections/first-sync", "netflix")["scope"] as? [String: Any])
            let words = try #require(scope["words"] as? [String: Any])
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix(words["everything"] as? String ?? "\u{0}") } == nil, "the picker shows on a live pass")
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

        private static let connections = "/api/app/me/connections"
        private static let welcomeHistory = "/api/app/welcome/history"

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

        /// Netflix's sign-in on a blank page, the session's cookie set and
        /// Done pressed, the page's next answer held so the pass stays issuing
        private func signIn(_ window: UIWindow, gate: DemoGate) async throws {
            let row = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("Netflix") }, "no Netflix row")
            _ = row.accessibilityActivate()
            var web: WKWebView?
            _ = await SnapshotWindow.frames(until: {
                web = window.rootViewController?.presentedViewController?.view.descendants(WKWebView.self).first
                return web != nil
            }, limit: 600)
            _ = await SnapshotWindow.settle()
            let page = try #require(web, "no sign-in page")
            let cookie = try #require(HTTPCookie(properties: [.name: "NetflixId", .value: "test-only", .domain: ".netflix.com", .path: "/"]))
            await page.configuration.websiteDataStore.httpCookieStore.setCookie(cookie)
            var done: NSObject?
            _ = await SnapshotWindow.frames(until: {
                done = AccessibilityTree.first(in: window) { $0 == "Done" }
                return done.map { !$0.accessibilityTraits.contains(.notEnabled) } ?? false
            }, limit: 300)
            await gate.close()
            _ = try #require(done, "no Done").accessibilityActivate()
            _ = await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController == nil }, limit: 600)
        }

        // MARK: Answers

        enum FrameError: Error { case missing(String) }

        static func json(_ path: String) throws -> [String: Any] {
            guard let object = try JSONSerialization.jsonObject(with: Data(TestPictures.answer(path).utf8)) as? [String: Any] else { throw FrameError.missing(path) }
            return object
        }

        static func text(_ object: [String: Any]) throws -> String {
            String(decoding: try JSONSerialization.data(withJSONObject: object), as: UTF8.self)
        }

        static func card(_ path: String, _ id: String) throws -> [String: Any] {
            guard let card = (try json(path)["cards"] as? [[String: Any]])?.first(where: { $0["id"] as? String == id }) else { throw FrameError.missing("\(path) \(id)") }
            return card
        }

        /// The page with `card` in its service's place; linked, it joins the
        /// wallet last
        private static func with(_ page: [String: Any], _ card: [String: Any]) -> [String: Any] {
            var page = page
            let cards = (page["cards"] as? [[String: Any]] ?? []).map { $0["id"] as? String == card["id"] as? String ? card : $0 }
            page["cards"] = cards
            guard let id = card["id"] as? String, card["state"] as? String != "none" else { return page }
            var order = ((page["wallet"] as? [String: Any])?["order"] as? [String] ?? []).filter { $0 != id }
            order.append(id)
            return wallet(page, order)
        }

        private static func wallet(_ page: [String: Any], _ order: [String]) -> [String: Any] {
            setting(page, "wallet", ["order": order])
        }

        private static func setting(_ page: [String: Any], _ key: String, _ value: Any) -> [String: Any] {
            var page = page
            page[key] = value
            return page
        }

        /// A card's state on another service: its identity (id, name, logo,
        /// colours, sign-in, words) from the page, its state from `card`,
        /// with the first service's name swapped in its words
        static func retarget(_ card: [String: Any], to page: [String: Any], _ id: String) -> [String: Any] {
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

        /// The sign-in pages blank: nothing leaves the test
        private static func blank(_ page: [String: Any]) -> [String: Any] {
            setting(page, "cards", (page["cards"] as? [[String: Any]] ?? []).map { card in
                guard let signIn = card["signIn"] as? [String: Any] else { return card }
                return setting(card, "signIn", setting(signIn, "url", "about:blank"))
            })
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
