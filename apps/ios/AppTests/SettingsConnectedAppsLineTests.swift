import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Connected apps row streams its line in, as the web's menu
    /// (`NavStateLines`): read as Settings opens, a ghost until it lands, a
    /// kept answer drawn at once; the page then opens on that same answer.
    @MainActor
    struct SettingsConnectedAppsLineTests {
        private static let path = "/api/app/me/connections"

        @Test func aColdOpenShowsTheLinesGhostThenItsWords() async throws {
            let gate = DemoGate([Self.path])
            let model = AppModel(services: DemoServices.services(.signedIn, gates: [gate], answers: [Self.path: try Self.linked()]))
            await model.refresh()
            let window = try show(model)
            defer { window.isHidden = true }

            let row = try #require(await Self.row(in: window), "no Connected apps row")
            #expect(Self.line(row).isEmpty, "a line before the read landed")
            Self.shoot(window, "settings-connected-apps-line-ghost-closed")
            await gate.open()
            #expect(await Self.line(in: window) == "Netflix connected")
        }

        @Test func aKeptAnswerDrawsAtOnce() async throws {
            let gate = DemoGate([Self.path])
            let model = AppModel(services: DemoServices.services(.signedIn, gates: [gate], answers: [Self.path: try Self.linked()]))
            await model.refresh()
            await gate.open()
            _ = try await model.load(ConnectedApps.connectedApps)
            // The revalidation as Settings opens never lands
            await gate.close()
            let window = try show(model)
            defer { window.isHidden = true }

            let row = try #require(await Self.row(in: window), "no Connected apps row")
            #expect(Self.line(row) == "Netflix connected", "the kept line wasn't drawn at once")
        }

        @Test func settingsThenTheirPageReadsTheAnswerOnce() async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log, answers: [Self.path: try Self.linked()]))
            await model.refresh()
            let window = try show(model)
            defer { window.isHidden = true }

            #expect(await Self.line(in: window) == "Netflix connected")
            let row = try #require(await Self.row(in: window))
            _ = row.accessibilityActivate()
            let card = await Self.first(in: window) { $0.hasPrefix("Netflix") }
            #expect(card != nil, "the page never showed its cards")
            _ = await SnapshotWindow.settle()
            #expect(log.all.filter { $0 == Self.path }.count == 1, "read \(log.all.filter { $0 == Self.path }.count) times")
        }

        // MARK: Helpers

        private func show(_ model: AppModel) throws -> UIWindow {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(SettingsHost(navigation: SettingsNavigation(), bar: pose.bar).environment(model), in: pose)
            AccessibilityTree.enable()
            return window
        }

        private static func row(in window: UIWindow) async -> NSObject? {
            await first(in: window) { $0 == String(localized: .connectedApps) }
        }

        private static func line(_ row: NSObject) -> String {
            row.accessibilityValue ?? ""
        }

        /// The row's line once it has words
        private static func line(in window: UIWindow) async -> String? {
            var text: String?
            await SnapshotWindow.frames(until: {
                text = AccessibilityTree.element(labelled: String(localized: .connectedApps), in: window).map(line)
                return !(text ?? "").isEmpty
            }, limit: 300)
            return text
        }

        private static func first(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }

        private static func linked() throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/connections/linked.json")
            return try String(contentsOf: file, encoding: .utf8)
        }

        private static func shoot(_ window: UIWindow, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}
