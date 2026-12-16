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

        /// The sign-in: Done is the toolbar's confirmation, Close its
        /// cancellation, Back and Forward the bottom bar; the hint in the
        /// server's words over the page. The page here is blank: no service
        /// is ever loaded by a test.
        @Test(arguments: ["closed", "tall", "wide"])
        func theSignInsDoneIsTheToolbarsConfirmation(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn, answers: ["/api/app/me/connections/link-code": try Self.blankLinkCode()])
            await model.refresh()
            // The sheet as the window's root: a cover in a pose window lays
            // its bars out against the simulator's own scene, not the pose.
            // The first sign-in also starts WebKit's processes (about 110 ms
            // on the main thread, once per launch); measured warm, as the
            // page's own cost.
            let sheet = ConnectionSignInSheet(service: "netflix", name: "Netflix", member: "test-member") { _ in }
                .environment(model)
            let warm = try SnapshotWindow.show(sheet, in: pose)
            AccessibilityTree.enable()
            _ = await element(in: warm) { $0 == "Done" }
            warm.isHidden = true

            let clock = ContinuousClock()
            let watch = MainThreadWatch("sign-in \(poseName)")
            let started = clock.now
            let window = try SnapshotWindow.show(sheet, in: pose)
            defer { window.isHidden = true }

            let done = await element(in: window) { $0 == "Done" }
            let elapsed = clock.now - started
            let longest = watch.stop()
            Self.record("sign-in \(poseName): Done shown \(elapsed.ms) ms, longest main-thread wait \(longest.ms) ms")
            #expect(done != nil, "\(poseName): no Done")
            #expect(longest < Self.budget, "\(poseName): the main thread stalled \(longest.ms) ms")
            #expect(AccessibilityTree.element(labelled: String(localized: .close), in: window) != nil, "\(poseName): no Close")
            let hint = await element(in: window) { $0.hasPrefix("Sign in to Netflix") }
            #expect(hint != nil, "\(poseName): no hint")
            #expect(AccessibilityTree.element(labelled: String(localized: .back), in: window) != nil, "\(poseName): no Back")
            #expect(AccessibilityTree.element(labelled: String(localized: .forward), in: window) != nil, "\(poseName): no Forward")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "connection-sign-in-\(poseName).png"))
            }
            await ConnectionWebStore.forget(member: "test-member", service: "netflix")
        }

        /// Debug on the simulator, warm: a frame and a half at 120 Hz is
        /// out of reach for a first layout, so the line is a stall a person
        /// would feel.
        static let budget = Duration.milliseconds(100)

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

        /// The contract's code, its page a blank one: nothing leaves the test.
        private static func blankLinkCode() throws -> String {
            try contract("connections-link-code/netflix.json").replacing("https://www.netflix.com/", with: "about:blank")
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

/// The sign-in's stores: one per member and service, remembered until
/// forgotten, every one forgotten with the session; and a page's question
/// answered exactly once.
@MainActor
struct ConnectionWebStoreTests {
    private let defaults = UserDefaults(suiteName: "ConnectionWebStoreTests-\(UUID().uuidString)")!

    @Test func eachMemberAndServiceHasAStoreOfItsOwnTheSameOnEveryLaunch() {
        let alex = ConnectionWebStore.identifier(member: "alex", service: "netflix")

        #expect(alex == ConnectionWebStore.identifier(member: "alex", service: "netflix"))
        #expect(alex != ConnectionWebStore.identifier(member: "kit", service: "netflix"))
        #expect(alex != ConnectionWebStore.identifier(member: "alex", service: "prime"))
    }

    @Test func aStoreIsKeptUntilItsForgottenAndTheSessionsEndForgetsThemAll() async {
        _ = ConnectionWebStore.store(member: "alex", service: "netflix", defaults: defaults)
        _ = ConnectionWebStore.store(member: "alex", service: "bbc", defaults: defaults)
        #expect(ConnectionWebStore.keeps(member: "alex", service: "netflix", defaults: defaults))

        await ConnectionWebStore.forget(member: "alex", service: "netflix", defaults: defaults)
        #expect(!ConnectionWebStore.keeps(member: "alex", service: "netflix", defaults: defaults))
        #expect(ConnectionWebStore.keeps(member: "alex", service: "bbc", defaults: defaults))

        await ConnectionWebStore.forgetAll(defaults: defaults)
        #expect(!ConnectionWebStore.keeps(member: "alex", service: "bbc", defaults: defaults))
    }

    @Test func aStoresCookiesGoWithIt() async throws {
        let store = ConnectionWebStore.store(member: "alex", service: "netflix", defaults: defaults)
        let cookie = try #require(HTTPCookie(properties: [.domain: ".netflix.com", .path: "/", .name: "NetflixId", .value: "v=2", .secure: "TRUE"]))
        await store.httpCookieStore.setCookie(cookie)
        #expect(await store.httpCookieStore.allCookies().count == 1)

        await ConnectionWebStore.forget(member: "alex", service: "netflix", defaults: defaults)

        let again = ConnectionWebStore.store(member: "alex", service: "netflix", defaults: defaults)
        #expect(await again.httpCookieStore.allCookies().isEmpty)
        await ConnectionWebStore.forget(member: "alex", service: "netflix", defaults: defaults)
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
