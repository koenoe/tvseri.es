import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Profile's Save and Cancel are the bar's (ACTION-AUDIT ST4, rule 5):
    /// Cancel in Back's place and Save there only while the form has a
    /// change to save (after a save it leaves, `SettingsSaveTests`); no Save
    /// or Cancel buttons left at the form's foot.
    @MainActor
    struct SettingsFormActionsTests {
        @Test func profilesSaveIsTheBarsOnceThereIsAChange() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.profile)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: SnapshotWindow.closed)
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
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Save changes", in: window) != nil }, limit: 120), "no Save in the bar for a change")
            let save = try #require(AccessibilityTree.element(labelled: "Save changes", in: window))
            #expect(!save.accessibilityTraits.contains(.notEnabled), "Save off with changes")
            #expect(AccessibilityTree.element(labelled: "Cancel", in: window) != nil, "no Cancel")
            #expect(AccessibilityTree.element(labelled: "Back", in: window) == nil, "Back beside Cancel")
        }

        private static func textField(in view: UIView) -> UITextField? {
            if let field = view as? UITextField { return field }
            return view.subviews.lazy.compactMap(textField).first
        }
    }
}
