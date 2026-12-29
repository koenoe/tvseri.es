import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct WelcomeOpeningFocusTests {
        @Test func backFromServicesReleasesTheFieldAndTheToast() async throws {
            let stage = try await WelcomeWindow(at: .services, in: SnapshotWindow.closed)
            defer { stage.hide() }
            let window = stage.window
            let words = try #require(stage.run.session.welcome?.actions)
            try #require(await SnapshotWindow.frames(until: { window.firstTextField != nil && stage.run.toast.pinnedBarTop != nil }))
            let field = try #require(window.firstTextField)
            try #require(field.becomeFirstResponder())
            await SnapshotWindow.settle()
            try #require(field.isFirstResponder)
            let back = try #require(AccessibilityTree.element(labelled: words.back, in: window))
            try #require(ToolbarItems.press(back, in: window))
            await SnapshotWindow.frames(45)
            #expect(stage.run.session.flow.isOpening)
            #expect(!field.isFirstResponder)
            #expect(stage.run.toast.pinnedBarTop == nil)
        }
    }
}
