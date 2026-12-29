import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct WelcomeReviewTests {
        @Test func reviewWithoutAPageIsALineOnly() async throws {
            let answer = DemoContract.edited(DemoContract.answer("welcome-history/brought-in")) { page in
                guard var cards = page["cards"] as? [[String: Any]] else { return }
                cards[0]["review"] = 3
                cards[0]["reviewCue"] = ["line": "3 to review", "button": "Review"]
                page["cards"] = cards
            }
            let stage = try await WelcomeWindow(at: .history, in: SnapshotWindow.tall, answers: ["/api/app/welcome/history": answer])
            defer { stage.hide() }
            try #require(await AccessibilityTree.element(in: stage.window) { $0.contains("3 to review") } != nil)
            #expect(AccessibilityTree.element(labelled: "Review", in: stage.window) == nil)
        }
    }
}
