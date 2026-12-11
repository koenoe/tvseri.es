import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The whole `/home/me` read failing fails each of its rows in its own
    /// slot, as the web's rows do when the profile read fails
    /// (`e2e/home-continue.spec.ts`: "the profile read failing is a failed
    /// row, not a signed-out page"), not one card for them all
    /// (STATE-GAPS row 40).
    @MainActor
    struct HomePersonalFailureTests {
        @Test func theWholeReadFailingFailsEachRowInItsSlot() async throws {
            let model = DemoServices.model(.signedIn, failures: ["GET /api/app/home/me": 503])
            await model.refresh()
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }

            let continueFailed = { AccessibilityTree.first(in: window) { $0.contains("Continue watching didn’t load.") } }
            #expect(await SnapshotWindow.frames(until: { continueFailed() != nil }, limit: 300), "Continue watching's failed row")
            #expect(AccessibilityTree.first(in: window) { $0.contains("This week for you didn’t load.") } != nil, "This week's failed row")
            #expect(AccessibilityTree.first(in: window) { $0.contains("Personal rows") } == nil, "one card for every row")
        }
    }
}
