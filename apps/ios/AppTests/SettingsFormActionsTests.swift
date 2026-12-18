import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Profile's Save and Cancel are Settings' header's (ACTION-AUDIT ST4,
    /// rule 5): Save the trailing circle, there only while the form has a
    /// change to save (after a save it leaves, `SettingsSaveTests`); no Save
    /// or Cancel buttons left at the form's foot.
    @MainActor
    struct SettingsFormActionsTests {
        @Test func profilesSaveIsTheHeadersOnceThereIsAChange() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.profile)
            let modal = SettingsModal(navigation: .constant(navigation), split: false, place: SettingsPlace(), onClose: {})
                .environment(model)
            let window = try SnapshotWindow.show(modal, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            var field: UITextField?
            #expect(await SnapshotWindow.frames(until: {
                field = Self.textField(in: window)
                return !(field?.text ?? "").isEmpty
            }, limit: 300), "the form never filled")
            #expect(AccessibilityTree.element(labelled: "Save changes", in: window) == nil, "Save with nothing changed")
            #expect(AccessibilityTree.element(labelled: "Saved", in: window) == nil, "the form's own Save is still there")
            #expect(AccessibilityTree.element(labelled: "Cancel", in: window) == nil, "Cancel with nothing changed")
            try #require(field).insertText("s")
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Save changes", in: window) != nil }, limit: 120), "no Save in the header for a change")
            let save = try #require(AccessibilityTree.element(labelled: "Save changes", in: window))
            let header = AccessibilityTree.frame(of: save, in: window)
            #expect(header.minY < 80, "Save isn't in the header: \(header)")
        }

        private static func textField(in view: UIView) -> UITextField? {
            if let field = view as? UITextField { return field }
            return view.subviews.lazy.compactMap(textField).first
        }

        /// With changes, Cancel takes the leading circle's place and Save
        /// is on.
        @Test func withChangesCancelLeadsAndSaveIsOn() async throws {
            AccessibilityTree.enable()
            let actions = SettingsFormActions()
            actions.show(save: .init(enabled: true) { true }, cancel: {})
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
