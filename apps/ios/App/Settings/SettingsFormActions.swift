import Observation
import SwiftUI

/// A Settings form's Save and Cancel, drawn in Settings' header rather
/// than at the form's foot (ACTION-AUDIT ST4, rule 5: sheet actions in the
/// sheet's bar): Save as the header's trailing confirm, Cancel in place of
/// the leading ‹ or × while the form has changes. The form says what it
/// has; Settings' header draws it. One per Settings, held by the modal.
@Observable @MainActor
final class SettingsFormActions {
    struct Save {
        let enabled: Bool
        let action: @MainActor () -> Void
    }

    /// Set while a form with a Save is shown.
    private(set) var save: Save?
    /// Set while that form has changes to throw away.
    private(set) var cancel: (@MainActor () -> Void)?

    func show(save: Save?, cancel: (@MainActor () -> Void)?) {
        self.save = save
        self.cancel = cancel
    }

    func clear() {
        save = nil
        cancel = nil
    }
}

extension EnvironmentValues {
    /// Settings' header actions; nil outside Settings.
    @Entry var settingsFormActions: SettingsFormActions?
}
