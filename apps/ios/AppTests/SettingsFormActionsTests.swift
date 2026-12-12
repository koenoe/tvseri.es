import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Profile's Save and Cancel are Settings' header's (ACTION-AUDIT ST4,
    /// rule 5): Save the trailing circle, off until there's a change to
    /// save; no Save or Cancel buttons left at the form's foot.
    @MainActor
    struct SettingsFormActionsTests {
        @Test func profilesSaveIsTheHeadersAndStartsOff() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.profile)
            let modal = SettingsModal(navigation: .constant(navigation), split: false, onClose: {})
                .environment(model)
            let window = try SnapshotWindow.show(modal, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Save changes", in: window) != nil }, limit: 300), "no Save in the header")
            let save = try #require(AccessibilityTree.element(labelled: "Save changes", in: window))
            #expect(save.accessibilityTraits.contains(.notEnabled), "Save on with nothing changed")
            let header = AccessibilityTree.frame(of: save, in: window)
            #expect(header.minY < 80, "Save isn't in the header: \(header)")
            #expect(AccessibilityTree.element(labelled: "Saved", in: window) == nil, "the form's own Save is still there")
            #expect(AccessibilityTree.element(labelled: "Cancel", in: window) == nil, "Cancel with nothing changed")
        }

        /// With changes, Cancel takes the leading circle's place and Save
        /// is on.
        @Test func withChangesCancelLeadsAndSaveIsOn() async throws {
            AccessibilityTree.enable()
            let actions = SettingsFormActions()
            actions.show(save: .init(enabled: true) {}, cancel: {})
            let header = SettingsHeader(title: "Profile", leading: .back, onClose: {}, onBack: {})
                .environment(\.settingsFormActions, actions)
            let window = try SnapshotWindow.show(header, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Cancel", in: window) != nil }, limit: 60), "no Cancel")
            #expect(AccessibilityTree.element(labelled: "Back", in: window) == nil, "Back beside Cancel")
            let save = try #require(AccessibilityTree.element(labelled: "Save changes", in: window))
            #expect(!save.accessibilityTraits.contains(.notEnabled), "Save off with changes")
        }
    }
}
