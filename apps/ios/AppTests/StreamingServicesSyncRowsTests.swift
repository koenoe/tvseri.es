import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Streaming services on the contract's answer with links
    /// (`settings-services/synced`): each row that can sync says where it
    /// stands and leads to its card, as the web's `RowSync`.
    @MainActor
    struct StreamingServicesSyncRowsTests {
        /// Linked: its line under the name and ↗, never ×; Plex keeps ×;
        /// not linked: Connect to sync beside ×; the note under the list
        @Test(arguments: ["closed", "tall", "wide"])
        func eachRowSaysWhereItStandsAndLeadsToItsCard(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(pose: pose)
            defer { window.isHidden = true }

            #expect(await element(in: window) { $0 == "Manage Netflix in Connected apps" } != nil, "\(poseName): no ↗ on Netflix")
            #expect(await element(in: window) { $0.contains(MiddleDot.keptWithPartBefore("Syncing · Robin")) } != nil, "\(poseName): no line under Netflix")
            #expect(AccessibilityTree.first(in: window) { $0 == "Remove Netflix" } == nil, "\(poseName): a linked service can't be removed here")
            #expect(AccessibilityTree.first(in: window) { $0 == "Manage Plex in Connected apps" } != nil)
            #expect(AccessibilityTree.first(in: window) { $0 == "Remove Plex" } != nil, "\(poseName): Plex keeps ×")
            #expect(AccessibilityTree.first(in: window) { $0 == "Connect to sync, Apple TV+" } != nil)
            #expect(AccessibilityTree.first(in: window) { $0 == "Remove Apple TV+" } != nil)
            #expect(AccessibilityTree.first(in: window) { $0 == "Remove ITVX" } != nil, "\(poseName): a service that can't sync is a plain row")
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix("Connected services stay in your list") } != nil, "\(poseName): no note")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-services-synced-\(poseName).png"))
            }
        }

        /// ↗ opens Connected apps with that service's card open
        @Test func manageOpensTheServicesCard() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let window = try await show(pose: pose)
            defer { window.isHidden = true }
            let manage = try #require(await element(in: window) { $0 == "Manage Netflix in Connected apps" })
            _ = manage.accessibilityActivate()
            // Nothing is linked in the demo's Connected apps: the open card asks to connect
            #expect(await element(in: window) { $0 == "Connect Netflix" } != nil, "Netflix's card didn't open")
        }

        /// Every row takes the tallest's height, so the drag's steps stay
        /// one row: at the largest text a row with a line is no taller
        /// than one without
        @Test func everyRowIsAsTallAsTheTallestAtTheLargestText() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let window = try await show(pose: pose, typeSize: .accessibility3)
            defer { window.isHidden = true }
            let names = ["service-row-8", "service-row-41"]
            _ = await SnapshotWindow.frames(until: { names.allSatisfy { SnapshotFrames.frames[$0] != nil } }, limit: 300)
            _ = await SnapshotWindow.settle()
            let linked = try #require(SnapshotFrames.frames["service-row-8"]?.height)
            let plain = try #require(SnapshotFrames.frames["service-row-41"]?.height)
            #expect(linked > 56, "the largest text should grow the row with a line")
            #expect(abs(linked - plain) < 0.5, "Netflix's row \(linked), ITVX's \(plain)")
        }

        /// After a Connected apps write the page reads again as it shows,
        /// never a read that left before; otherwise it reads nothing more.
        @Test func thePageReadsAgainOnlyAfterConnectedAppsChanged() async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log))
            await model.refresh()
            let data = SettingsData()
            let reads = { log.all.filter { $0.hasPrefix("/api/app/me/watch-providers") }.count }

            await data.loadServices(model)
            await data.refreshStaleServices(model)
            #expect(reads() == 1)

            await data.loadConnectedApps(model, joining: false)
            await data.refreshStaleServices(model)
            #expect(reads() == 2)
            await data.refreshStaleServices(model)
            #expect(reads() == 2)
        }

        private func show(pose: SnapshotWindow.Pose, typeSize: DynamicTypeSize = .large) async throws -> UIWindow {
            let model = DemoServices.model(.signedIn, answers: ["/api/app/me/watch-providers": try Self.contract("settings-services/synced.json")])
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.services)
            SnapshotFrames.frames = [:]
            let host = SettingsHost(navigation: navigation, bar: pose.bar)
                .environment(model)
                .environment(\.dynamicTypeSize, typeSize)
            let window = try SnapshotWindow.show(host, in: pose)
            AccessibilityTree.enable()
            return window
        }

        private static func contract(_ path: String) throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try String(contentsOf: file, encoding: .utf8)
        }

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
