import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct CaptionedPosterTests {
        /// Essentials read "Severance" as a button, "Severance" again, then
        /// "2022"; a length's grid never read its runtimes.
        @Test func voiceOverReadsAPosterOnceWithItsFact() async throws {
            AccessibilityTree.enable()
            let poster = CaptionedPoster(
                tile: PosterTile(id: 1, poster: "", title: "Severance", source: "test", width: 112),
                fact: "2022"
            )
            let window = try SnapshotWindow.show(NavigationStack { poster }.environment(DemoServices.model(.signedOut)), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Severance", in: window) != nil })
            #expect(AccessibilityTree.elements(in: window) { $0 == "Severance" }.count == 1)
            #expect(AccessibilityTree.element(labelled: "Severance", in: window)?.accessibilityValue == "2022")
            #expect(AccessibilityTree.element(labelled: "2022", in: window) == nil)
        }
    }
}
