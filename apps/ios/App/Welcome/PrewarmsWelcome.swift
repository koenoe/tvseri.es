import Core
import SwiftUI

extension View {
    /// Reads the welcome's answers for `part` while this card shows, so the
    /// welcome opens at that step already drawn; a ghost reads nothing.
    func prewarmsWelcome(at part: SetupPart, isGhost: Bool) -> some View {
        modifier(PrewarmsWelcome(part: part, isGhost: isGhost))
    }
}

private struct PrewarmsWelcome: ViewModifier {
    let part: SetupPart
    let isGhost: Bool

    @Environment(AppModel.self) private var model

    private struct Key: Equatable {
        let part: SetupPart
        let isGhost: Bool
    }

    func body(content: Content) -> some View {
        content.task(id: Key(part: part, isGhost: isGhost)) {
            guard !isGhost else { return }
            await WelcomeSession.prewarm(model: model, target: part)
        }
    }
}
