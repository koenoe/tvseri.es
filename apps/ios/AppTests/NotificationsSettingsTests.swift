import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Notifications: its line in the list, a row pressed, and one
    /// the server refuses.
    @MainActor
    struct NotificationsSettingsTests {
        private static let title = String(localized: .notifications)

        @Test(arguments: [(PushPermission.on, "On"), (.unasked, "Not on yet"), (.denied, "Off in iOS")])
        func theRowSaysWhetherMessagesCanCome(_ says: PushPermission, _ line: String) async throws {
            let model = DemoServices.model(.signedIn, push: DemoPush(says))
            await model.refresh()
            let window = try show(model, nil)
            defer { window.isHidden = true }

            let row = try #require(await AccessibilityTree.element(in: window) { $0 == Self.title })
            #expect(await SnapshotWindow.frames(until: { row.accessibilityValue == line }, limit: 300), "\(row.accessibilityValue ?? "nothing")")
        }

        @Test func aRowPressedIsOffAtOnceAndCountsInTheList() async throws {
            let book = DemoBook()
            let gate = DemoGate(["/api/app/me/notifications/episodes"])
            let model = AppModel(services: DemoServices.services(.signedIn, gates: [gate], book: book))
            await model.refresh()
            let data = SettingsData()
            await data.loadNotifications(model)
            let episodes = try #require(data.notifications?.rows.first { $0.id == .episodes })

            data.setNotifications(.episodes, on: false, model) { _ in Issue.record("refused") }
            #expect(!data.hears(episodes), "it waits for the server")

            book["GET /api/app/me/notifications"] = DemoContract.answer("notifications/member") { page in
                var rows = page["rows"] as? [[String: Any]] ?? []
                for index in rows.indices where rows[index]["id"] as? String == "episodes" { rows[index]["on"] = false }
                page["rows"] = rows
            }
            await gate.open()
            await SnapshotWindow.frames(until: { data.notifications?.onCount == 4 }, limit: 300)
            #expect(data.notifications?.onCount == 4)
        }

        @Test func aRefusedPressIsBackAsItWas() async throws {
            let model = DemoServices.model(.signedIn, failures: ["PUT /api/app/me/notifications/followers": 503])
            await model.refresh()
            let data = SettingsData()
            await data.loadNotifications(model)
            let followers = try #require(data.notifications?.rows.first { $0.id == .followers })
            var failures = 0

            data.setNotifications(.followers, on: false, model) { _ in failures += 1 }
            await SnapshotWindow.frames(until: { failures > 0 }, limit: 300)

            #expect(failures == 1)
            #expect(data.hears(followers))
        }

        private func show(_ model: AppModel, _ section: SettingsSection?) throws -> UIWindow {
            var navigation = SettingsNavigation()
            if let section { navigation.open(section) }
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: SnapshotWindow.closed)
            AccessibilityTree.enable()
            return window
        }
    }
}
