import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The top of Home: the gap under the member's own rows whichever of
    /// them is there, and what a tile there knows of its series.
    @MainActor
    struct HomeTopTests {
        /// A Spotlight slide is one link named by its series; its rank and
        /// facts are spoken after the name
        @Test func aSlideSaysItsRankAndFacts() async throws {
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
            let tile = try #require(home.sections.first { $0.kind == .spotlight }?.items.first)
            let model = DemoServices.model(.signedOut)
            await model.refresh()
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            var slide: NSObject?
            _ = await SnapshotWindow.frames(until: {
                slide = AccessibilityTree.elements(in: window) { $0 == tile.title }.first { $0.accessibilityValue?.isEmpty == false }
                return slide != nil
            }, limit: 300)
            #expect(slide?.accessibilityValue == ([tile.label] + tile.facts).joined(separator: ", "))
        }
    }
}
