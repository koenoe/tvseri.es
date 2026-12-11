import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Share is only on the Series, Person and Stats pages (owner rule 10,
    /// ACTION-AUDIT KT1): no tile's long-press menu offers it, signed in or
    /// out. The menu's keys are hosted as plain views, since a context
    /// menu's content isn't in the tree until it opens.
    @MainActor
    struct SeriesMenuShareTests {
        private static let contexts: [SeriesMenuContext] = [
            .continueWatching(title: "The Bear"),
            .thisWeek(),
            .discovery(),
            .premiere,
        ]

        @Test(arguments: [DemoServices.Mode.signedIn, .signedOut])
        func noMenuOffersShare(_ scenario: DemoServices.Mode) async throws {
            let model = DemoServices.model(scenario)
            await model.refresh()
            AccessibilityTree.enable()
            for context in Self.contexts {
                let keys = VStack { SeriesMenuKeys(seriesID: 136_315, context: context) }
                    .environment(model)
                let window = try SnapshotWindow.show(keys, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(3)
                #expect(AccessibilityTree.first(in: window) { $0.hasPrefix("Share") } == nil, "\(context): a Share in the menu")
            }
        }

        /// Signed out a discovery tile still asks to sign in.
        @Test func signedOutDiscoveryKeepsSignIn() async throws {
            let model = DemoServices.model(.signedOut)
            AccessibilityTree.enable()
            let keys = VStack { SeriesMenuKeys(seriesID: 136_315, context: .discovery()) }
                .environment(model)
            let window = try SnapshotWindow.show(keys, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Sign in to track", in: window) != nil }, limit: 60))
        }
    }
}
