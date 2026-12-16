import Core
import SwiftUI
import Testing
import UIKit
import WebKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Connected apps through the shell's own host, in every Duo
    /// pose, on the contract's answers: the cards in the server's order and
    /// words, the sign-in sheet's toolbar, and how long each takes to show.
    @MainActor
    struct ConnectedAppsSettingsTests {
        @Test(arguments: ["closed", "tall", "wide"])
        func theLinkedServiceShowsItsStatusWithItsMoment(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("connections/linked.json")
            // The process's first window pays for fonts and the Kit once,
            // whatever it shows; the open measured is a warm one
            let warm = try await show(pose: pose, answer: answer)
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("connection-netflix", in: warm.bounds) }, limit: 300)
            warm.isHidden = true

            let clock = ContinuousClock()
            let watch = MainThreadWatch("connected apps \(poseName)")
            let started = clock.now
            let window = try await show(pose: pose, answer: answer)
            defer { window.isHidden = true }
            let shown = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("connection-netflix", in: window.bounds) }, limit: 300)
            let elapsed = clock.now - started
            let longest = watch.stop()
            #expect(shown, "\(poseName): Netflix's card never showed")
            Self.record("connected apps \(poseName): first card \(elapsed.ms) ms, longest main-thread wait \(longest.ms) ms")
            #expect(longest < Self.budget, "\(poseName): the main thread stalled \(longest.ms) ms")

            let status = await element(in: window) { $0.contains("Syncing · Robin · last sync") }
            #expect(status != nil, "\(poseName): no status line with its moment")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-\(poseName).png"))
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func aServiceToConnectShowsItsStepsAndConnect(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(pose: pose, answer: Self.contract("connections/signed-out.json"))
            defer { window.isHidden = true }

            let connect = await element(in: window) { $0 == "Connect again" }
            #expect(connect != nil, "\(poseName): the signed-out card opens first with Connect again")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-signed-out-\(poseName).png"))
            }
        }

        /// A link whose first sync is still to start opens on How far back
        /// (Since, the day, Everything) and Sync now, as the web's card.
        @Test(arguments: ["closed", "tall", "wide"])
        func aFirstSyncStillToStartAsksHowFarBack(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(pose: pose, answer: Self.contract("connections/first-sync.json"))
            defer { window.isHidden = true }

            let syncNow = await element(in: window) { $0 == "Sync now" }
            #expect(syncNow != nil, "\(poseName): no Sync now")
            #expect(AccessibilityTree.first(in: window, where: { $0 == "How far back" }) != nil, "\(poseName): no How far back")
            #expect(AccessibilityTree.first(in: window, where: { $0.hasPrefix("Sync since ") }) != nil, "\(poseName): no day button")
            #expect(AccessibilityTree.first(in: window, where: { $0 == "Everything" }) != nil, "\(poseName): no Everything")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-first-sync-\(poseName).png"))
            }
        }

        /// "Sync since" as the popover draws it, today picked (the month's
        /// selected day must read against its tint)
        @Test func theDayPickerReadsWithTodayPicked() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(Self.contract("connections/first-sync.json").utf8))
            let scope = try #require(page.cards.first?.scope)
            let today = Calendar.current.startOfDay(for: .now)
            let picker = ConnectionSincePicker(scope: scope, selected: today, now: .now) { _ in }
                .background(Color(.ground))
            let window = try SnapshotWindow.show(picker, in: pose)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            #expect(AccessibilityTree.first(in: window, where: { $0 == scope.words.picker.title }) != nil)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-since-picker-closed.png"))
            }
        }

        /// A run under way: its counts on the Sync row, no How far back
        @Test func aRunUnderWayShowsItsCountsAndAsksNoMore() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let window = try await show(pose: pose, answer: Self.contract("connections/syncing.json"))
            defer { window.isHidden = true }

            let sync = await element(in: window) { $0 == "Sync" }
            #expect(sync != nil)
            #expect(AccessibilityTree.first(in: window, where: { $0 == "How far back" }) == nil)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-syncing-closed.png"))
            }
        }

        /// The sign-in: Done is the toolbar's confirmation, Close its
        /// cancellation, Back and Forward the bottom bar; the hint in the
        /// server's words over the page. The page here is blank: no service
        /// is ever loaded by a test.
        @Test(arguments: ["closed", "tall", "wide"])
        func theSignInsDoneIsTheToolbarsConfirmation(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let signIn = try Self.blankSignIn()
            // The sheet as the window's root: a cover in a pose window lays
            // its bars out against the simulator's own scene, not the pose.
            // The first sign-in also starts WebKit's processes (about 110 ms
            // on the main thread, once per launch); measured warm, as the
            // page's own cost.
            func sheet(_ web: ConnectionWebPage) -> some View {
                ConnectionSignInSheet(service: "netflix", signIn: signIn, web: web, done: "Done", unreachable: "") { _ in }
                    .environment(model)
            }
            let warm = try SnapshotWindow.show(sheet(ConnectionWebPage(signIn: signIn)), in: pose)
            AccessibilityTree.enable()
            _ = await element(in: warm) { $0 == "Done" }
            warm.isHidden = true

            // The page is made at Connect's tap, before the cover moves:
            // its own cost, measured apart
            let clock = ContinuousClock()
            let made = clock.now
            let web = ConnectionWebPage(signIn: signIn)
            let making = clock.now - made
            let watch = MainThreadWatch("sign-in \(poseName)")
            let started = clock.now
            let window = try SnapshotWindow.show(sheet(web), in: pose)
            defer { window.isHidden = true }

            let done = await element(in: window) { $0 == "Done" }
            let elapsed = clock.now - started
            let longest = watch.stop()
            Self.record("sign-in \(poseName): page made at the tap \(making.ms) ms; Done shown \(elapsed.ms) ms, longest main-thread wait \(longest.ms) ms")
            #expect(done != nil, "\(poseName): no Done")
            #expect(longest < Self.signInBudget, "\(poseName): the main thread stalled \(longest.ms) ms")
            #expect(AccessibilityTree.element(labelled: String(localized: .close), in: window) != nil, "\(poseName): no Close")
            let hint = await element(in: window) { $0.hasPrefix("Sign in to Netflix") }
            #expect(hint != nil, "\(poseName): no hint")
            #expect(AccessibilityTree.element(labelled: String(localized: .back), in: window) != nil, "\(poseName): no Back")
            #expect(AccessibilityTree.element(labelled: String(localized: .forward), in: window) != nil, "\(poseName): no Forward")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "connection-sign-in-\(poseName).png"))
            }
        }

        /// Debug on the simulator, warm: a frame and a half at 120 Hz is
        /// out of reach for a first layout, so the line is a stall a person
        /// would feel.
        static let budget = Duration.milliseconds(100)

        /// The sign-in's own line: attaching a `WebView` to a page on a
        /// fresh in-memory session starts its web process, 90 to 125 ms on
        /// the main thread whatever the sheet around it (making the page
        /// costs 6). The store can't be kept warm: it must go with the
        /// sign-in. Reported for a decision; a rise past this line fails.
        static let signInBudget = Duration.milliseconds(150)

        // MARK: Helpers

        /// Numbers beside the screenshots, for the report.
        private static func record(_ line: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let file = URL(filePath: folder).appending(path: "measures.txt")
            let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
            try? (old + line + "\n").write(to: file, atomically: true, encoding: .utf8)
        }

        private func show(pose: SnapshotWindow.Pose, answer: String) async throws -> UIWindow {
            let model = DemoServices.model(.signedIn, answers: ["/api/app/me/connections": answer])
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: pose.bar).environment(model), in: pose)
            AccessibilityTree.enable()
            return window
        }

        private static func contract(_ path: String) throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try String(contentsOf: file, encoding: .utf8)
        }

        /// Netflix's sign-in from the contract, its page a blank one:
        /// nothing leaves the test.
        static func blankSignIn() throws -> ConnectionCard.SignIn {
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(contract("connections/none.json").replacing("https://www.netflix.com/", with: "about:blank").utf8))
            return try #require(page.cards.first { $0.id == "netflix" }?.signIn)
        }

        /// The first element whose label matches, once it's drawn.
        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }
    }
}

/// The sign-in's page keeps nothing on the phone: its store lives in
/// memory and goes with it, whether the member pressed Done or Close; and a
/// page's question is answered exactly once.
@MainActor
struct ConnectionWebPageTests {
    /// What the link sends for the jar's real cookies, against
    /// `ConnectionCookieSchema`: its eight keys, a session cookie's expiry
    /// null, another's in whole seconds (the server jar's unit), SameSite
    /// lower case or null
    @Test func theLinkSendsTheJarsCookiesInTheSchemasShape() throws {
        let session = try #require(HTTPCookie(properties: [
            .domain: ".netflix.com", .path: "/", .name: "NetflixId", .value: "v%3D3",
            .secure: "TRUE", .sameSitePolicy: HTTPCookieStringPolicy.sameSiteLax,
        ]))
        let lasting = try #require(HTTPCookie(properties: [
            .domain: "www.netflix.com", .path: "/browse", .name: "nfvdid", .value: "abc",
            .expires: Date(timeIntervalSince1970: 1_800_000_000.75),
        ]))
        let data = try JSONEncoder().encode([ConnectionCookie(session), ConnectionCookie(lasting)])
        let sent = try #require(try JSONSerialization.jsonObject(with: data) as? [[String: Any]])
        let keys: Set = ["domain", "expiresDate", "httpOnly", "name", "path", "sameSite", "secure", "value"]
        #expect(sent.allSatisfy { Set($0.keys) == keys })
        #expect(sent[0]["expiresDate"] is NSNull)
        #expect(sent[0]["sameSite"] as? String == "lax")
        #expect(sent[0]["secure"] as? Bool == true)
        #expect(sent[0]["httpOnly"] as? Bool == false)
        #expect(sent[0]["domain"] as? String == ".netflix.com")
        #expect(sent[1]["expiresDate"] as? Int == 1_800_000_000)
        #expect(sent[1]["sameSite"] is NSNull)
        #expect(sent[1]["path"] as? String == "/browse")
    }

    @Test func theSignInsStoreLivesInMemoryAndAddsNoneToTheDisk() async throws {
        let web = ConnectionWebPage(signIn: try WindowSuites.ConnectedAppsSettingsTests.blankSignIn())
        #expect(!web.store.isPersistent)
        let cookie = try #require(HTTPCookie(properties: [.domain: ".netflix.com", .path: "/", .name: "NetflixId", .value: "v=2", .secure: "TRUE"]))
        await web.store.httpCookieStore.setCookie(cookie)
        #expect(await web.jar().map(\.name) == ["NetflixId"])

        web.close()

        // A new sign-in starts signed out: nothing carried over
        let next = ConnectionWebPage(signIn: try WindowSuites.ConnectedAppsSettingsTests.blankSignIn())
        #expect(await next.jar().isEmpty)
        next.close()
    }

    /// The web's `pollDelay`: 5 s in a run's first minute, then 30 s
    @Test func thePollIsQuickWhileARunStartsThenEasy() {
        #expect(ConnectionSyncPollDelay.after(0) == .seconds(5))
        #expect(ConnectionSyncPollDelay.after(59) == .seconds(5))
        #expect(ConnectionSyncPollDelay.after(60) == .seconds(30))
    }

    /// The review's bug: a second question overwrote the first, whose page
    /// then waited for ever.
    @Test func aQuestionIsAnsweredOnceWhateverHappensToIt() {
        var answers: [String] = []
        let question = PageQuestion(kind: .confirm, message: "Leave?") { answer in
            if case .ok = answer { answers.append("ok") } else { answers.append("cancel") }
        }
        question.answer(.ok(nil))
        question.answer(.cancel)
        #expect(answers == ["ok"])

        var dropped: [String] = []
        do {
            _ = PageQuestion(kind: .alert, message: "Hi") { _ in dropped.append("cancel") }
        }
        #expect(dropped == ["cancel"])
    }
}
