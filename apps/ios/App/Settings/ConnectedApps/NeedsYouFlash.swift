import SwiftUI

/// The open card's one "look here" (the web's `NeedsYouFlashContext`): a
/// card that opened on its own, because it needs the member or was asked
/// for (Home's sync note), rings its primary action once after its fold,
/// until a press on any card calls it off.
struct NeedsYouFlash {
    let due: Bool
    let end: () -> Void
}

extension EnvironmentValues {
    @Entry var needsYouFlash: NeedsYouFlash?
}

extension View {
    /// A primary action that takes the open card's flash (Connect, Connect
    /// again, Sync now): the web's `FlashTarget`
    func needsYouFlashTarget() -> some View {
        modifier(NeedsYouFlashTarget())
    }
}

private struct NeedsYouFlashTarget: ViewModifier {
    @Environment(\.needsYouFlash) private var flash

    func body(content: Content) -> some View {
        content.flashOnce(when: flash?.due ?? false, in: Capsule(), onDone: { flash?.end() })
    }
}
