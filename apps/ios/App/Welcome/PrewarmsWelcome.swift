import Core
import SwiftUI

extension View {
    /// Reads the welcome's answers for `part` while this card shows, so the
    /// welcome opens at that step already drawn; a ghost reads nothing.
    func prewarmsWelcome(at part: SetupPart) -> some View {
        modifier(PrewarmsWelcome(part: part))
    }
}

private struct PrewarmsWelcome: ViewModifier {
    let part: SetupPart

    @Environment(AppModel.self) private var model
    @Environment(\.redactionReasons) private var redactionReasons

    func body(content: Content) -> some View {
        content.task(id: redactionReasons.isGhost ? nil : part) {
            guard !redactionReasons.isGhost else { return }
            await WelcomeSession.prewarm(model: model, target: part)
        }
    }
}
