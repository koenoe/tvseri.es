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
        /// This week's failed card is headed by the last heading an answer
        /// brought (the slot hint): the app has no words of its own for it,
        /// so before any there is no This week card.
        @Test(arguments: [true, false])
        func theWholeReadFailingFailsEachRowInItsSlot(seenHeading: Bool) async throws {
            let suite = "home-whole-failed-\(seenHeading)"
            let defaults = try #require(UserDefaults(suiteName: suite))
            defaults.removePersistentDomain(forName: suite)
            HomeSlotHint(thisWeekCount: 2, thisWeekHead: seenHeading ? .sample : nil).save(to: defaults)
            let model = AppModel(services: DemoServices.services(.signedIn, failures: ["GET /api/app/home/me": 503]), defaults: defaults)
            await model.refresh()
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }

            let continueFailed = { AccessibilityTree.first(in: window) { $0.contains("Continue watching didn’t load.") } }
            #expect(await SnapshotWindow.frames(until: { continueFailed() != nil }, limit: 300), "Continue watching's failed row")
            let weekFailed = AccessibilityTree.first(in: window) { $0.contains("\(HomeMe.ThisWeekHead.sample.title) didn’t load.") }
            #expect((weekFailed != nil) == seenHeading, "This week's failed row only under a heading the server gave")
            #expect(AccessibilityTree.first(in: window) { $0.contains("Personal rows") } == nil, "one card for every row")
        }
    }
}
