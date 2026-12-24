import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A person page whose parts didn't load.
    @MainActor
    struct PersonFailureTests {
        private static let cranston = 17_419
        private static let page = "/api/app/person/\(cranston)"

        private func show(_ model: AppModel) throws -> UIWindow {
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let root = NavigationStack { PersonScreen(route: PersonRoute(id: Self.cranston, name: "Bryan Cranston")) }
            return try SnapshotWindow.show(root.environment(model), in: SnapshotWindow.closed)
        }

        /// Every failed section's card starts where the page's words do.
        @Test func aFailedSectionKeepsThePagesMargin() async throws {
            AccessibilityTree.enable()
            var answer = try #require(try JSONSerialization.jsonObject(with: Data(DemoPersonData.cranston.utf8)) as? [String: Any])
            let sections = ["knownFor": "Known for", "career": "Career", "series": "Series", "collaborators": "Frequent collaborators", "awards": "Awards"]
            for key in sections.keys {
                var part = try #require(answer[key] as? [String: Any], "no \(key)")
                part["state"] = "failed"
                answer[key] = part
            }
            let body = String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self)
            let window = try show(DemoServices.model(.signedOut, answers: [Self.page: body]))
            defer { window.isHidden = true }

            for title in sections.values {
                let line = { AccessibilityTree.first(in: window) { $0.hasPrefix("\(title) didn") } }
                #expect(await SnapshotWindow.frames(until: { line() != nil }, limit: 300), "\(title) never said it failed")
                guard let line = line() else { continue }
                // The slot's own 16 and its card's.
                let edge = Spacing.page + Spacing.s16 * 2
                #expect(abs(AccessibilityTree.frame(of: line, in: window).minX - edge) <= 1, "\(title)'s card starts at \(AccessibilityTree.frame(of: line, in: window).minX), not \(edge)")
            }
        }
    }
}
