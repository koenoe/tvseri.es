import Core
import SwiftUI

/// The screens' side of Core's `ServicesEditor`: the model's writes, the
/// page's snappy animation and the screen's toasts.
extension ServicesEditor {
    func save(
        _ next: [StreamingService],
        data: SettingsData,
        model: AppModel,
        toast: ToastCenter?,
        reduceMotion: Bool,
        message: String?,
        onSaved: (@MainActor () async -> Void)? = nil
    ) {
        save(next, on: data, writes: .model(model), feedback: .screen(toast, reduceMotion: reduceMotion), message: message, onSaved: onSaved)
    }

    func choose(
        _ code: String,
        announce: Bool,
        data: SettingsData,
        model: AppModel,
        toast: ToastCenter?,
        reduceMotion: Bool,
        onSaved: (@MainActor () async -> Void)? = nil
    ) {
        let name = data.services?.countryName(code) ?? code
        let message = announce ? String(localized: .regionChosen(name)) : nil
        choose(code, on: data, writes: .model(model), feedback: .screen(toast, reduceMotion: reduceMotion), message: message, onSaved: onSaved)
    }
}

extension ServicesFeedback {
    /// A change animates as the page's other moves; a toast offers Undo; a
    /// failed write says "Couldn't save", or asks to sign in again.
    static func screen(_ toast: ToastCenter?, reduceMotion: Bool) -> ServicesFeedback {
        ServicesFeedback(
            animate: { change in withAnimation(reduceMotion ? nil : .snappy(duration: 0.24), change) },
            announce: { message, undo in
                toast?.show(message, undoLabel: String(localized: .undo), undo: undo)
            },
            failed: { error in
                if error.endedSession {
                    toast?.showSignIn()
                } else {
                    toast?.show(String(localized: .saveFailed), isError: true)
                }
            }
        )
    }
}
