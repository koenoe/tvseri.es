import Observation
import SwiftUI
import UIKit

/// A Settings form's Save and Cancel, drawn in Settings' header rather
/// than at the form's foot (ACTION-AUDIT ST4, rule 5: sheet actions in the
/// sheet's bar): Save as the header's trailing confirm, Cancel in place of
/// the leading ‹ or × while the form has changes. The form says what it
/// has; Settings' header draws it. One per Settings, held by the modal.
///
/// Every form saves through `runSave()` (owner, 12 Dec: a saved profile
/// gave no sign at all): the keyboard goes down first, so the form's toast
/// isn't under it; the button turns to "Saved" for a second once the save
/// lands, then leaves, as the form has nothing left to save. The form
/// stays open, as the web's does, for its toast's Undo.
@Observable @MainActor
final class SettingsFormActions {
    struct Save {
        let enabled: Bool
        /// Writes the form; whether it saved. The form shows its own toast.
        let action: @MainActor () async -> Bool
    }

    /// What the header's trailing slot shows.
    enum Confirm: Equatable {
        case save(enabled: Bool)
        case saved
    }

    /// How long "Saved" stays before the button leaves.
    static let savedFor = Duration.seconds(1)

    /// Set while a form with changes to save is shown.
    private(set) var save: Save?
    /// Set while that form has changes to throw away.
    private(set) var cancel: (@MainActor () -> Void)?
    private var phase = Phase.idle
    @ObservationIgnored private var run = 0

    private enum Phase {
        case idle, saving, saved
    }

    /// Save while the form has changes (held, not pressable, while it
    /// writes), Saved for `savedFor` after a save lands, otherwise nothing.
    var confirm: Confirm? {
        switch phase {
        case .saving: .save(enabled: false)
        case .saved: .saved
        case .idle: save.map { .save(enabled: $0.enabled) }
        }
    }

    func show(save: Save?, cancel: (@MainActor () -> Void)?) {
        self.save = save
        self.cancel = cancel
    }

    func clear() {
        save = nil
        cancel = nil
        run += 1
        phase = .idle
    }

    /// The header's Save, and a form's own (Return on its last field).
    func runSave(reduceMotion: Bool = false) {
        guard let save, save.enabled, phase == .idle else { return }
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        run += 1
        let mine = run
        phase = .saving
        Task {
            let saved = await save.action()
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
    /// Settings' header actions; nil outside Settings.
    @Entry var settingsFormActions: SettingsFormActions?
}
