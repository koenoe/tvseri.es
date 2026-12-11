import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A landing's actions (ACTION-AUDIT LA6, LA7): its end card has no Back
    /// of its own (Back is the bar's), and a decade's card opens through the
    /// shared overlay host, with Close, like every other overlay.
    @MainActor
    struct LandingActionsTests {
        @Test func theEndCardHasNoBack() async throws {
            AccessibilityTree.enable()
            let card = LandingEndCard(title: "That’s the 2010s", line: "Back to Discover for more.")
            let window = try SnapshotWindow.show(card, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(3)
            #expect(AccessibilityTree.first(in: window) { $0 == "Back" || $0 == "Back to Discover" } == nil)
        }

        @Test func aDecadeCardOpensWithClose() async throws {
            AccessibilityTree.enable()
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                let root = NavigationStack {
                    LandingScreen(kind: .decade, slug: "2010s")
                        .landingNavigation(path: .constant(NavigationPath()), onDiscover: true)
                }
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }

                let row = { AccessibilityTree.first(in: window) { $0.hasPrefix("1. Game of Thrones") } }
                #expect(await SnapshotWindow.frames(until: { row() != nil }, limit: 300), "\(pose.name): no ranked row")
                _ = row()?.accessibilityActivate()
                #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Close", in: window) != nil }, limit: 120), "\(pose.name): the card opened without Close")
            }
        }
    }
}
