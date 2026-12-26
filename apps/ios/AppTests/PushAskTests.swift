import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// "Tell me" stands where the approved page has it, asks iOS once, and is
    /// gone everywhere after any answer.
    @MainActor
    struct PushAskTests {
        private static let tellMe = String(localized: .tellMe)

        @Test func onlyThePressedAskSaysItWill() {
            #expect(PushAsk(.unasked, asked: false) == .offered)
            #expect(PushAsk(.on, asked: true) == .told)
            #expect(PushAsk(.on, asked: false) == .gone)
            #expect(PushAsk(.denied, asked: true) == .gone)
            #expect(PushAsk(nil, asked: false) == .gone, "a button before iOS has said")
        }

        @Test func aPassAsksAboutWhatItDoesNext() throws {
            #expect(try Self.about("connections/syncing") == .firstSync)
            #expect(try Self.about("connections/linked") == .signOut("Netflix"))
            // Still to start: How far back comes first
            #expect(try Self.about("connections/first-sync") == nil)
            // Stopped already, and the one that never syncs by itself
            #expect(try Self.about("connections/signed-out") == nil)
            #expect(try Self.about("connections/profile-changed") == nil)
            #expect(try Self.about("connections/disney-linked") == nil)
        }

        private static func about(_ fixture: String) throws -> PushAskRow.About? {
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(DemoContract.answer(fixture).utf8))
            return PushAskRow.About(try #require(page.cards.first { $0.state != .none }))
        }

        // MARK: In a window

        @Test(arguments: SnapshotWindow.all)
        func thePassPageAsksOnceThenSaysSo(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn, answers: ["/api/app/me/connections": DemoContract.answer("connections/linked")], push: DemoPush(.unasked))
            var navigation = SettingsNavigation()
            navigation.openConnectedApp("netflix")
            try await expectAsk(SettingsHost(navigation: navigation), model, pose, as: "pass")
        }

        @Test(arguments: SnapshotWindow.all + [SnapshotWindow.iPhone])
        func theWelcomesFirstSyncAsksOnceThenSaysSo(_ pose: SnapshotWindow.Pose) async throws {
            let syncing = try JSONSerialization.jsonObject(with: Data(DemoContract.answer("connections/syncing").utf8)) as? [String: Any]
            let netflix = try #require((syncing?["cards"] as? [Any])?.first)
            let running = DemoContract.answer("welcome-history/just-linked") { answer in
                answer["cards"] = [netflix] + (answer["cards"] as? [Any] ?? []).dropFirst()
            }
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": running], push: DemoPush(.unasked))
            await model.refresh()
            try await expectAsk(WelcomeCover(run: WelcomeRun(at: .history, model: model), onClose: {}), model, pose, as: "welcome", over: "Go to Home")
        }

        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.iPhone])
        func aDayStillToComeAsksOnceThenSaysSo(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn, push: DemoPush(.unasked))
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let calendar = try JSONDecoder().decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
            session.revealCalendarDay(try #require(calendar.days.last?.date))
            let library = OwnerLibrary(navigation: LibraryNavigation(selection: .calendar), presenter: ProfilePresenter(session: session))
            try await expectAsk(library, model, pose, as: "day")
        }

        /// The ask shows, on screen; pressed, its answer stands there and no
        /// button asks again.
        private func expectAsk(_ root: some View, _ model: AppModel, _ pose: SnapshotWindow.Pose, as name: String, over foot: String? = nil) async throws {
            AccessibilityTree.enable()
            if model.me == nil { await model.refresh() }
            let window = try SnapshotWindow.show(root.environment(model), in: pose, systemInsets: pose.systemInsets)
            defer { window.isHidden = true }
            let button = try #require(await AccessibilityTree.element(in: window, limit: 900) { $0 == Self.tellMe }, "\(name) \(pose.name): no \(Self.tellMe)")
            await SnapshotWindow.settle()
            let frame = button.accessibilityFrame
            #expect(window.bounds.contains(frame), "\(name) \(pose.name): Tell me at \(frame)")
            if let foot {
                let bar = try #require(AccessibilityTree.element(labelled: foot, in: window), "\(name) \(pose.name): no \(foot)").accessibilityFrame
                #expect(frame.maxY < bar.minY, "\(name) \(pose.name): Tell me at \(frame) is under the foot at \(bar)")
            }
            SnapshotPNG.save(window, as: "push-ask-\(name)-\(pose.name)")

            _ = button.accessibilityActivate()
            #expect(await AccessibilityTree.gone(in: window) { $0 == Self.tellMe }, "\(name) \(pose.name): it still asks")
            await SnapshotWindow.settle()
            #expect(model.pushPermission == .on)
            let told = AccessibilityTree.first(in: window) { $0.contains(String(localized: .wellTellYou)) || $0.contains(String(localized: .askSignOutTold)) || $0.contains(String(localized: .askFirstSyncTold)) }
            #expect(told != nil, "\(name) \(pose.name): nothing says it will")
            SnapshotPNG.save(window, as: "push-ask-\(name)-\(pose.name)-told")
        }
    }
}
