import Observation
import SwiftUI
import UIKit

/// A Settings form's Save and Cancel, drawn in Settings' bar rather
/// than at the form's foot (ACTION-AUDIT ST4, rule 5): Save as its trailing
/// confirm, Cancel in place of Back while the form has changes. The form says what it
/// has; the bar draws it (`SettingsBar`). One per Settings, held by its page.
///
/// Every form saves through `runSave()` (owner, 12 Dec: a saved profile
/// gave no sign at all): the keyboard goes down first, so the form's toast
/// isn't under it; the button turns to "Saved" for a second once the save
/// lands, then leaves, as the form has nothing left to save. The form
/// stays open, as the web's does, for its toast's Undo.
@Observable @MainActor
final class SettingsFormActions {
    struct Form {
        let canSave: Bool
        /// Writes the form; whether it saved. The form shows its own toast.
        let save: @MainActor () async -> Bool
        /// Throws its changes away
        let cancel: @MainActor () -> Void
    }

    /// What the bar's trailing item shows.
    enum Confirm: Equatable {
        case save(enabled: Bool)
        case saved
    }

    /// How long "Saved" stays before the button leaves.
    static let savedFor = Duration.seconds(1)

    /// The form shown, while it has changes
    private var form: Form?
    private var phase = Phase.idle
    @ObservationIgnored private var run = 0

    private enum Phase {
        case idle, saving, saved
    }

    var cancel: (@MainActor () -> Void)? { form?.cancel }

    /// Save while the form has changes (held, not pressable, while it
    /// writes), Saved for `savedFor` after a save lands, otherwise nothing.
    var confirm: Confirm? {
        switch phase {
        case .saving: .save(enabled: false)
        case .saved: .saved
        case .idle: form.map { .save(enabled: $0.canSave) }
        }
    }

    func show(_ form: Form?) {
        self.form = form
    }

    func clear() {
        form = nil
        run += 1
        phase = .idle
    }

    /// The header's Save, and a form's own (Return on its last field).
    func runSave(reduceMotion: Bool = false) {
        guard let form, form.canSave, phase == .idle else { return }
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        run += 1
        let mine = run
        phase = .saving
        Task {
            let saved = await form.save()
            guard mine == run else { return }
            guard saved else {
                phase = .idle
                return
            }
            withAnimation(reduceMotion ? nil : Swap.arrive) { phase = .saved }
            try? await Task.sleep(for: Self.savedFor)
            guard mine == run else { return }
            withAnimation(reduceMotion ? nil : Swap.leave) { phase = .idle }
        }
    }
}

extension EnvironmentValues {
    /// Settings' bar actions; nil outside Settings.
    @Entry var settingsFormActions: SettingsFormActions?
}
